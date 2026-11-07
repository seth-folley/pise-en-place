import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { minimatch } from "minimatch";
import { compilePattern, relativePath, validateSkill } from "./manifest.ts";
import { clean, git, type Repository, type TreeEntry } from "./source.ts";
import { skillNamePattern, type DiscoveredSkill, type InstallItem, type ManagedSkill } from "./types.ts";

const ignored = new Set([".git", ".github", ".claude-plugin", ".codex-plugin", ".gitignore", ".DS_Store", "node_modules"]);
const ignoredPath = (path: string) => path.split("/").some((part) => ignored.has(part));

function metadata(text: string, skillPath: string): DiscoveredSkill {
	const { frontmatter } = parseFrontmatter<Record<string, unknown>>(text);
	const { name, description } = frontmatter;
	if (typeof name !== "string" || name.length > 64 || !skillNamePattern.test(name) || typeof description !== "string" || !description.trim() || description.length > 1024) throw new Error(`Invalid skill frontmatter at ${skillPath}/SKILL.md`);
	const warnings: string[] = [];
	if (frontmatter["argument-hint"] || text.includes("$ARGUMENTS")) warnings.push("Uses host-specific argument syntax; Pi appends arguments as a user request.");
	if (/CLAUDE_PLUGIN_ROOT|CODEX_PLUGIN_ROOT|~\/\.(claude|codex)|\.(claude|codex)\/skills/.test(text)) warnings.push("References Claude/Codex-specific paths or plugin variables; review compatibility.");
	if (/https:\/\/github\.com\/[^\s)]+\/blob\/(main|master)\//.test(text)) warnings.push("References documentation on a moving upstream branch rather than the installed revision.");
	return { name, description: clean(description), skillPath, warnings };
}

export async function discover(repository: Repository): Promise<{ skills: DiscoveredSkill[]; warnings: string[] }> {
	const skills: DiscoveredSkill[] = [];
	const warnings: string[] = [];
	for (const entry of await repository.entries()) {
		if (posix.basename(entry.path) !== "SKILL.md" || ignoredPath(entry.path)) continue;
		if (entry.mode !== "100644" && entry.mode !== "100755") { warnings.push(`Skipped non-regular skill file: ${clean(entry.path)}`); continue; }
		try { skills.push(metadata((await repository.blob(entry.object)).toString(), posix.dirname(entry.path))); }
		catch (error) { warnings.push(clean((error as Error).message)); }
	}
	const counts = new Map<string, number>();
	for (const skill of skills) counts.set(skill.name, (counts.get(skill.name) ?? 0) + 1);
	for (const skill of skills) if (counts.get(skill.name)! > 1) skill.warnings.push("Duplicate skill name in this repository; select at most one source path.");
	return { skills, warnings };
}

function excluded(path: string, patterns: string[]): boolean {
	return patterns.some((pattern) => {
		const normalized = pattern.replace(/\/$/, "");
		const parts = path.split("/");
		return parts.some((_part, index) => minimatch(parts.slice(0, index + 1).join("/"), normalized, { dot: true, matchBase: !normalized.includes("/") }));
	});
}

async function files(root: string): Promise<string[]> {
	const result: string[] = [];
	async function walk(at: string) {
		for (const entry of await readdir(join(root, at), { withFileTypes: true })) {
			const path = posix.join(at, entry.name);
			if (entry.isDirectory()) await walk(path);
			else if (entry.isFile()) result.push(path);
			else throw new Error(`Non-regular staged file: ${path}`);
		}
	}
	await walk("");
	return result;
}

async function postProcess(payload: string, skill: ManagedSkill): Promise<void> {
	for (const path of skill.postProcess?.removePaths ?? []) {
		if (path === "." || path.split("/").every((part) => part === ".")) throw new Error("Cannot remove the skill root");
		await rm(join(payload, path), { recursive: true, force: true });
	}
	for (const rule of skill.postProcess?.textReplacements ?? []) {
		for (const file of await files(payload)) {
			if (!minimatch(file, rule.path, { dot: true })) continue;
			const path = join(payload, file);
			await writeFile(path, (await readFile(path, "utf8")).split(rule.find).join(rule.replace ?? ""));
		}
	}
	for (const rule of skill.postProcess?.deleteMatchingLines ?? []) {
		const pattern = compilePattern(rule.pattern);
		for (const file of await files(payload)) {
			if (!minimatch(file, rule.path, { dot: true })) continue;
			const path = join(payload, file);
			const lines = (await readFile(path, "utf8")).match(/[^\n]*\n|[^\n]+$/g) ?? [];
			await writeFile(path, lines.filter((line) => !pattern.test(line)).join(""));
		}
	}
}

export function requireSkillEntry(entries: TreeEntry[], skill: ManagedSkill): void {
	const path = posix.join(skill.skillPath ?? ".", "SKILL.md");
	const entry = entries.find((entry) => entry.path === path);
	if (!entry || entry.type !== "blob" || !["100644", "100755"].includes(entry.mode)) {
		throw new Error(`No regular SKILL.md for ${skill.name} at ${clean(path)} in the candidate revision. Check skillPath in the skills manifest.`);
	}
}

export async function stageSkill(repository: Repository, skill: ManagedSkill, stagingRoot: string): Promise<InstallItem> {
	validateSkill(skill);
	const root = posix.normalize(skill.skillPath ?? ".");
	const prefix = root === "." ? "" : `${root}/`;
	const entries = await repository.entries();
	requireSkillEntry(entries, skill);
	const selected: Array<{ entry: TreeEntry; path: string }> = [];
	for (const entry of entries) {
		if (!entry.path.startsWith(prefix)) continue;
		const path = entry.path.slice(prefix.length);
		if (!path || ignoredPath(path) || excluded(path, skill.excludePaths ?? [])) continue;
		relativePath(path, "repository payload path");
		if (!["100644", "100755"].includes(entry.mode) || entry.type !== "blob") throw new Error(`Symlinks and submodules are not imported: ${clean(entry.path)}`);
		selected.push({ entry, path });
	}
	if (!selected.some(({ path }) => path === "SKILL.md")) throw new Error(`No SKILL.md at ${root} in the approved revision`);
	// Preserve ancestor notices which otherwise disappear when importing a nested skill.
	for (const entry of entries) {
		const parent = posix.dirname(entry.path);
		if (!/^LICEN[CS]E(?:[.-].*)?$|^COPYING(?:[.-].*)?$|^NOTICE(?:[.-].*)?$/i.test(posix.basename(entry.path))) continue;
		if (parent !== "." && !root.startsWith(`${parent}/`)) continue;
		if (entry.type !== "blob" || !["100644", "100755"].includes(entry.mode)) throw new Error(`Non-regular upstream license: ${clean(entry.path)}`);
		relativePath(entry.path, "license path");
		selected.push({ entry, path: `.upstream-licenses/${entry.path}` });
	}
	const payload = join(stagingRoot, skill.name);
	await mkdir(payload, { recursive: true });
	let size = 0;
	for (const { entry, path } of selected) {
		const content = await repository.blob(entry.object);
		size += content.byteLength;
		if (size > 50 * 1024 * 1024) throw new Error(`Skill ${skill.name} exceeds the 50 MiB payload limit`);
		const destination = join(payload, path);
		await mkdir(dirname(destination), { recursive: true });
		await writeFile(destination, content, { mode: entry.mode === "100755" ? 0o755 : 0o644 });
	}
	const before = join(stagingRoot, `.${skill.name}-before`);
	await cp(payload, before, { recursive: true });
	await postProcess(payload, skill);
	const parsed = metadata(await readFile(join(payload, "SKILL.md"), "utf8"), root);
	if (parsed.name !== skill.name) throw new Error(`Installed skill name ${parsed.name} does not match ${skill.name}`);
	const diff = (await git(["diff", "--no-index", "--no-ext-diff", "--no-textconv", "--", before, payload], undefined, 10_000, [1])).toString();
	return { skill, payload, ...(diff ? { postProcessDiff: diff.split(before).join("before-post-process").split(payload).join(skill.name) } : {}) };
}
