import { cp, lstat, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve, sep } from "node:path";
import { readSnapshot, validateSkill } from "./manifest.ts";
import type { InstallItem, InstallResult, ManagerPaths, Snapshot } from "./types.ts";

async function exists(path: string): Promise<boolean> {
	try { await lstat(path); return true; } catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
		throw error;
	}
}

async function atomicWrite(path: string, content: string): Promise<void> {
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, content, { mode: 0o600, flag: "wx" });
		await rename(temporary, path);
	} catch (error) {
		await rm(temporary, { force: true }).catch(() => {});
		throw error;
	}
}

// Read-only preview; commitInstall repeats these checks while holding the lock.
export async function checkConflicts(paths: ManagerPaths, snapshot: Snapshot, items: Array<{ name: string }>): Promise<void> {
	const names = new Set<string>();
	for (const item of items) {
		if (names.has(item.name)) throw new Error(`Multiple selected skills have the name ${item.name}`);
		names.add(item.name);
		if (snapshot.manifest.skills.some((skill) => skill.name.toLowerCase() === item.name.toLowerCase()) || await exists(join(paths.skillsDirectory, item.name))) throw new Error(`Skill already exists: ${item.name}. Use /skillz interactive for managed updates; nothing was overwritten.`);
	}
}

/** Install staged payloads as one batch. Backups/journal remain if rollback or cleanup fails.
 * Interruptions deliberately fail closed: the next writer reports the retained lock path.
 * Never infer that a lock is stale from age (another Pi process may still be working).
 */
export async function commitInstall(paths: ManagerPaths, snapshot: Snapshot, items: InstallItem[], adding: boolean,
	afterMove?: (name: string) => Promise<void>): Promise<InstallResult> {
	if (items.length === 0) return { names: [], diffs: [] };
	const names = new Set<string>();
	for (const { skill } of items) {
		validateSkill(skill);
		if (names.has(skill.name.toLowerCase())) throw new Error(`Duplicate skill name: ${skill.name}`);
		names.add(skill.name.toLowerCase());
	}
	await mkdir(paths.skillsDirectory, { recursive: true });
	await mkdir(dirname(paths.manifestPath), { recursive: true });
	const lock = join(paths.skillsDirectory, ".update-lock");
	try { await mkdir(lock); }
	catch (error) {
		if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Error(`Skill installation is locked: ${lock}. Another installer may be running. If interrupted, inspect journal.json and backups there before recovery; do not discard the lock.`);
		throw error;
	}
	let committed = false;
	let retain = false;
	const moved: Array<{ target: string; backup: string; existed: boolean; installed: boolean }> = [];
	const diffs: string[] = [];
	try {
		await writeFile(join(lock, "owner.json"), JSON.stringify({ pid: process.pid, started: new Date().toISOString() }));
		if ((await readSnapshot(paths.manifestPath)).raw !== snapshot.raw) throw new Error("Skills manifest changed after review; run the command again");
		if (adding) await checkConflicts(paths, snapshot, items.map(({ skill }) => skill));
		for (const { skill, payload } of items) {
			const target = join(paths.skillsDirectory, skill.name);
			for (const protectedPath of [paths.manifestPath, paths.diffDirectory]) {
				if (resolve(target) === resolve(protectedPath) || resolve(protectedPath).startsWith(`${resolve(target)}${sep}`)) throw new Error("Skill destination conflicts with manifest or diff storage");
			}
			if (await exists(target)) {
				const stat = await lstat(target);
				if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`Skill destination is not a regular directory: ${target}`);
			}
			if (!adding && !snapshot.manifest.skills.some((entry) => entry.name === skill.name && entry.enabled !== false)) throw new Error(`Skill is no longer enabled and managed: ${skill.name}`);
			await cp(payload, join(lock, "incoming", skill.name), { recursive: true });
		}
		const next = structuredClone(snapshot.manifest);
		for (const { skill } of items) {
			const index = next.skills.findIndex((entry) => entry.name === skill.name);
			if (index < 0) next.skills.push(skill); else next.skills[index] = skill;
		}
		const nextRaw = `${JSON.stringify(next, null, 2)}\n`;
		await mkdir(join(lock, "backups"));
		await writeFile(join(lock, "manifest-before.json"), snapshot.raw ?? "null", { mode: 0o600 });
		await writeFile(join(lock, "manifest-after.json"), nextRaw, { mode: 0o600 });
		const journal = {
			manifestPath: resolve(paths.manifestPath), manifestExisted: snapshot.raw !== null,
			phase: "prepared", entries: [] as Array<{ name: string; target: string; existed: boolean }>,
		};
		for (const { skill } of items) journal.entries.push({ name: skill.name, target: resolve(paths.skillsDirectory, skill.name), existed: await exists(join(paths.skillsDirectory, skill.name)) });
		await atomicWrite(join(lock, "journal.json"), JSON.stringify(journal, null, 2));
		// Fail before touching live payloads if diff artifacts cannot be preserved.
		for (const item of items) if (item.postProcessDiff) {
			await mkdir(paths.diffDirectory, { recursive: true });
			const file = join(paths.diffDirectory, `${item.skill.name}-${randomUUID()}.diff`);
			await writeFile(file, item.postProcessDiff, { mode: 0o600 });
			diffs.push(file);
		}
		if ((await readSnapshot(paths.manifestPath)).raw !== snapshot.raw) throw new Error("Skills manifest changed during staging; run the command again");
		for (const entry of journal.entries) {
			const operation = { target: entry.target, backup: join(lock, "backups", entry.name), existed: entry.existed, installed: false };
			if (entry.existed) await rename(operation.target, operation.backup);
			moved.push(operation);
			await rename(join(lock, "incoming", entry.name), operation.target);
			operation.installed = true;
			await afterMove?.(entry.name);
		}
		await atomicWrite(paths.manifestPath, nextRaw);
		committed = true;
		journal.phase = "committed";
		await atomicWrite(join(lock, "journal.json"), JSON.stringify(journal, null, 2));
	} catch (error) {
		if (committed) {
			retain = true;
			throw new Error(`Skills were installed, but transaction cleanup failed. Inspect ${lock}: ${(error as Error).message}`);
		}
		try {
			for (const operation of moved.reverse()) {
				if (operation.installed) await rm(operation.target, { recursive: true, force: true });
				if (operation.existed) await rename(operation.backup, operation.target);
			}
		} catch (rollbackError) {
			retain = true;
			throw new Error(`Installation failed and rollback needs recovery at ${lock}: ${(rollbackError as Error).message}; original error: ${(error as Error).message}`);
		}
		throw error;
	} finally {
		if (!retain) {
			try { await rm(lock, { recursive: true, force: true }); }
			catch { throw new Error(`Transaction ${committed ? "committed" : "rolled back"}, but cleanup needs attention at ${lock}`); }
		}
	}
	return { names: items.map(({ skill }) => skill.name), diffs };
}

export async function intervalRemaining(paths: ManagerPaths): Promise<number> {
	try {
		const stamp = Number(await readFile(join(paths.skillsDirectory, ".last-update"), "utf8"));
		return Number.isFinite(stamp) ? Math.max(0, Math.ceil(stamp + paths.intervalSeconds - Date.now() / 1000)) : 0;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
		throw error;
	}
}

export async function markSynced(paths: ManagerPaths): Promise<void> {
	await writeFile(join(paths.skillsDirectory, ".last-update"), `${Math.floor(Date.now() / 1000)}\n`);
}
