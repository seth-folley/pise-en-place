import { execFileSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { discover, stageSkill } from "../extensions/skills/manager/discovery.ts";
import { checkConflicts, commitInstall, intervalRemaining } from "../extensions/skills/manager/install.ts";
import { readSnapshot, validateSkill } from "../extensions/skills/manager/manifest.ts";
import * as sources from "../extensions/skills/manager/source.ts";
import { checkUpdates, reviewCandidate } from "../extensions/skills/manager/updates.ts";
import { addSkills, interactiveUpdate, syncSkills, type SetupContext } from "../extensions/skills/manager/workflows.ts";
import type { ManagedSkill, ManagerPaths, Release, Snapshot } from "../extensions/skills/manager/types.ts";

const temporary: string[] = [];
async function temp() { const root = await mkdtemp(join(tmpdir(), "skillz-test-")); temporary.push(root); return root; }
function run(repo: string, ...args: string[]): string {
	return execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
async function put(root: string, file: string, text: string) { await mkdir(join(root, file, ".."), { recursive: true }); await writeFile(join(root, file), text); }
const skillText = (name = "example", extra = "") => `---\nname: ${name}\ndescription: Example skill\n---\n\n# ${name}\n${extra}\n`;
async function fixture() {
	const root = await temp();
	const repo = join(root, "upstream"); await mkdir(repo); run(repo, "init", "-q", "-b", "trunk");
	await put(repo, "plugins/core/skills/example/SKILL.md", skillText());
	await put(repo, "plugins/core/skills/example/resources/help.md", "Original resource\nCOURSE line\n");
	await put(repo, "LICENSE", "Upstream attribution\n");
	run(repo, "add", "."); run(repo, "commit", "-qm", "Initial skill");
	const first = run(repo, "rev-parse", "HEAD");
	const paths: ManagerPaths = { skillsDirectory: join(root, "installed"), manifestPath: join(root, "installed", "manifest.json"), diffDirectory: join(root, "diffs"), intervalSeconds: 86400 };
	const skill: ManagedSkill = { name: "example", source: repo, ref: first, skillPath: "plugins/core/skills/example", tracking: { kind: "branch", branch: "trunk" }, enabled: true };
	return { root, repo, first, paths, skill };
}
async function manifest(paths: ManagerPaths, skills: ManagedSkill[], extra = {}) { await put(join(paths.manifestPath, ".."), "manifest.json", JSON.stringify({ ...extra, skills }, null, 2)); return readSnapshot(paths.manifestPath); }
async function advance(repo: string, text = "Updated resource") { await put(repo, "plugins/core/skills/example/resources/help.md", text); run(repo, "add", "."); run(repo, "commit", "-qm", text); return run(repo, "rev-parse", "HEAD"); }
async function staged(f: Awaited<ReturnType<typeof fixture>>, skill = f.skill) {
	return sources.withRepository(f.repo, skill.approvedCommit ?? skill.ref, (repository) => stageSkill(repository, skill, join(f.root, `stage-${Math.random()}`)));
}

// Drive the real shared custom UI, rather than replacing selection with canned arrays.
function ui(choices: Array<"first" | "second" | "all" | "cancel">, confirmed = true, onConfirm?: () => Promise<void>): SetupContext & { titles: string[]; previews: string[] } {
	const titles: string[] = [], previews: string[] = [];
	const theme = { fg: (_: string, text: string) => text, bg: (_: string, text: string) => text, bold: (text: string) => text };
	return { hasUI: true, mode: "tui", titles, previews, ui: {
		custom: async <T>(factory: (...args: any[]) => any): Promise<T> => new Promise<T>((done) => {
			const component = factory({ requestRender() {} }, theme, undefined, done);
			titles.push(component.render(80)[0]);
			const choice = choices.shift();
			if (choice === "cancel") { component.handleInput("\x1b"); return; }
			if (choice === "second") component.handleInput("\t");
			if (titles.at(-1)?.includes("Choose skills") || titles.at(-1)?.includes("Choose skill updates")) {
				component.handleInput(" ");
				if (choice === "all") { component.handleInput("\t"); component.handleInput(" "); }
			}
			component.handleInput("\r");
		}),
		confirm: async (_title, message) => { previews.push(message); await onConfirm?.(); return confirmed; },
	} };
}
afterEach(async () => { vi.restoreAllMocks(); await Promise.all(temporary.splice(0).map((root) => rm(root, { recursive: true, force: true }))); });

describe("skill source resolution", () => {
	it("normalizes HTTPS repository URLs and rejects credentials, branch URLs, and alternate protocols", () => {
		expect(sources.repositoryURL("https://github.com/owner/repo.git/")).toBe("https://github.com/owner/repo");
		for (const url of ["git@github.com:owner/repo", "file:///tmp/repo", "https://user:secret@github.com/o/r", "https://github.com/o/r/tree/main", "https://github.com/o/r?x=1"]) expect(() => sources.repositoryURL(url)).toThrow();
	});
	it("finds the actual default branch and resolves annotated tags to commits", async () => {
		const f = await fixture();
		run(f.repo, "tag", "-a", "v1.0.0", "-m", "Release");
		expect(await sources.defaultBranch(f.repo)).toBe("trunk");
		expect(await sources.resolveRemote(f.repo, "refs/tags/v1.0.0")).toBe(f.first);
	});
	it("uses a published stable release rather than treating tags as releases", async () => {
		const request = vi.fn().mockResolvedValue({ id: 3, tag_name: "v2", draft: false, prerelease: false, body: "Changes" });
		expect(await sources.latestRelease("https://github.com/o/r", request)).toMatchObject({ id: 3, tag: "v2", notes: "Changes" });
		expect(request).toHaveBeenCalledWith("repos/o/r/releases/latest");
	});
	it.each([{ releases: [] }, { releases: [{ draft: false, prerelease: true }] }])("handles no stable release without swallowing access failures: %j", async ({ releases }) => {
		const request = vi.fn().mockRejectedValueOnce(Object.assign(new Error("Not found"), { status: 404 })).mockResolvedValueOnce(releases);
		expect(await sources.latestRelease("https://github.com/o/r", request)).toBeUndefined();
	});
	it("does not treat rate limits or inaccessible repositories as no releases", async () => {
		await expect(sources.latestRelease("https://github.com/o/r", vi.fn().mockRejectedValue(Object.assign(new Error("Rate limit"), { status: 403 })))).rejects.toThrow("Rate limit");
		await expect(sources.latestRelease("https://github.com/o/r", vi.fn().mockRejectedValue(Object.assign(new Error("Not found"), { status: 404 })))).rejects.toThrow("Not found");
	});
	it("ignores project-local Git URL rewrites", async () => {
		const f = await fixture();
		const original = process.cwd();
		run(f.repo, "config", `url.${f.repo}.insteadOf`, "/definitely-missing-skillz-source");
		try {
			process.chdir(f.repo);
			await expect(sources.defaultBranch("/definitely-missing-skillz-source")).rejects.toThrow("Git ls-remote failed");
		} finally { process.chdir(original); }
	});
});

describe("discovery and payload staging", () => {
	it("discovers nested plugin skills and copies supporting resources and ancestor licenses", async () => {
		const f = await fixture();
		await sources.withRepository(f.repo, f.first, async (repository) => {
			expect((await discover(repository)).skills).toMatchObject([{ name: "example", skillPath: f.skill.skillPath }]);
			const item = await stageSkill(repository, f.skill, join(f.root, "stage"));
			expect(await readFile(join(item.payload, "resources/help.md"), "utf8")).toContain("Original");
			expect(await readFile(join(item.payload, ".upstream-licenses/LICENSE"), "utf8")).toContain("attribution");
		});
	});
	it("reports malformed frontmatter and duplicate names", async () => {
		const f = await fixture();
		await put(f.repo, "other/SKILL.md", skillText()); await put(f.repo, "bad/SKILL.md", "---\nname: BAD\n---\n");
		run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Extra skills");
		await sources.withRepository(f.repo, run(f.repo, "rev-parse", "HEAD"), async (repository) => {
			const result = await discover(repository);
			expect(result.skills).toHaveLength(2);
			expect(result.skills.every((skill) => skill.warnings.some((warning) => warning.includes("Duplicate")))).toBe(true);
			expect(result.warnings.join()).toContain("Invalid skill frontmatter");
		});
	});
	it("reports host-specific syntax without modifying it", async () => {
		const f = await fixture();
		await put(f.repo, "plugins/core/skills/example/SKILL.md", skillText("example", "$ARGUMENTS ~/.claude/skills/example"));
		run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Host syntax");
		await sources.withRepository(f.repo, run(f.repo, "rev-parse", "HEAD"), async (repository) => {
			expect((await discover(repository)).skills[0].warnings).toHaveLength(2);
		});
	});
	it("rejects symlink payloads without dereferencing them", async () => {
		const f = await fixture();
		await symlink("/etc/passwd", join(f.repo, f.skill.skillPath!, "escape")); run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Symlink");
		await expect(sources.withRepository(f.repo, run(f.repo, "rev-parse", "HEAD"), (repository) => stageSkill(repository, f.skill, join(f.root, "stage")))).rejects.toThrow("Symlinks and submodules");
	});
	it("preserves exclusions and all existing post-processing operations, including (?i)", async () => {
		const f = await fixture();
		await put(f.repo, "plugins/core/skills/example/remove-me/file", "Remove"); await put(f.repo, "plugins/core/skills/example/excluded.txt", "Exclude");
		run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Post-process fixture");
		const skill = { ...f.skill, ref: run(f.repo, "rev-parse", "HEAD"), excludePaths: ["excluded.txt"], postProcess: { removePaths: ["remove-me"], textReplacements: [{ path: "**/*.md", find: "Original", replace: "Replacement" }], deleteMatchingLines: [{ path: "**/*.md", pattern: "(?i)course" }] } };
		const item = await staged(f, skill);
		expect(await readFile(join(item.payload, "resources/help.md"), "utf8")).toBe("Replacement resource\n");
		await expect(lstat(join(item.payload, "excluded.txt"))).rejects.toMatchObject({ code: "ENOENT" });
		await expect(lstat(join(item.payload, "remove-me"))).rejects.toMatchObject({ code: "ENOENT" });
		expect(item.postProcessDiff).toContain("-COURSE line");
	});
});

describe("manifest and transactions", () => {
	it("rejects traversal, malformed tracking, and competing pin fields", async () => {
		const f = await fixture();
		for (const patch of [{ name: "../escape" }, { skillPath: "../escape" }, { excludePaths: ["../escape"] }, { tracking: { kind: "other" } }, { ref: "main" }, { approvedCommit: f.first }]) expect(() => validateSkill({ ...f.skill, ...patch } as ManagedSkill)).toThrow();
	});
	it("preserves unknown manifest/skill fields and disabled legacy entries", async () => {
		const f = await fixture();
		const snapshot = await manifest(f.paths, [{ ...f.skill, custom: { retain: true } }, { name: "disabled", enabled: false } as ManagedSkill], { customRoot: true });
		await commitInstall(f.paths, snapshot, [await staged(f, snapshot.manifest.skills[0])], false);
		expect((await readSnapshot(f.paths.manifestPath)).manifest).toMatchObject({ customRoot: true, skills: [{ custom: { retain: true } }, { name: "disabled", enabled: false }] });
	});
	it("rejects same-name imports, unmanaged targets, and duplicate selections", async () => {
		const f = await fixture(); const empty = await readSnapshot(f.paths.manifestPath);
		await expect(checkConflicts(f.paths, empty, [{ name: "example" }, { name: "example" }])).rejects.toThrow("Multiple");
		await mkdir(join(f.paths.skillsDirectory, "example"), { recursive: true });
		await expect(checkConflicts(f.paths, empty, [{ name: "example" }])).rejects.toThrow("already exists");
	});
	it("detects a stale review before installing", async () => {
		const f = await fixture(); const snapshot = await readSnapshot(f.paths.manifestPath); const item = await staged(f);
		await manifest(f.paths, [], { changed: true });
		await expect(commitInstall(f.paths, snapshot, [item], true)).rejects.toThrow("changed after review");
		await expect(lstat(join(f.paths.skillsDirectory, "example"))).rejects.toMatchObject({ code: "ENOENT" });
	});
	it("rolls back live files on ordinary failure and leaves pins unchanged", async () => {
		const f = await fixture(); let snapshot = await readSnapshot(f.paths.manifestPath);
		await commitInstall(f.paths, snapshot, [await staged(f)], true);
		snapshot = await readSnapshot(f.paths.manifestPath);
		const ref = await advance(f.repo); const item = await staged(f, { ...f.skill, ref });
		await expect(commitInstall(f.paths, snapshot, [item], false, async () => { throw new Error("Injected failure"); })).rejects.toThrow("Injected failure");
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toContain("Original");
		await expect(lstat(join(f.paths.skillsDirectory, ".update-lock"))).rejects.toMatchObject({ code: "ENOENT" });
	});
	it("retains original payloads and journal when the installer process exits mid-transaction", async () => {
		const f = await fixture(); let snapshot = await readSnapshot(f.paths.manifestPath);
		await commitInstall(f.paths, snapshot, [await staged(f)], true);
		snapshot = await readSnapshot(f.paths.manifestPath);
		const item = await staged(f, { ...f.skill, ref: await advance(f.repo) });
		const script = `const { commitInstall } = require(${JSON.stringify(join(process.cwd(), "extensions/skills/manager/install.ts"))}); commitInstall(${JSON.stringify(f.paths)}, ${JSON.stringify(snapshot)}, ${JSON.stringify([item])}, false, async () => process.exit(77)).catch(e => { console.error(e); process.exit(1); });`;
		expect(() => execFileSync(process.execPath, ["--import", "tsx", "-e", script], { stdio: "pipe" })).toThrow();
		const lock = join(f.paths.skillsDirectory, ".update-lock");
		expect(JSON.parse(await readFile(join(lock, "journal.json"), "utf8")).phase).toBe("prepared");
		expect(await readFile(join(lock, "backups/example/resources/help.md"), "utf8")).toContain("Original");
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
		await expect(commitInstall(f.paths, snapshot, [item], false)).rejects.toThrow("locked");
	});
	it("fails closed on retained interrupted-install state", async () => {
		const f = await fixture(); const snapshot = await readSnapshot(f.paths.manifestPath); const item = await staged(f);
		await mkdir(join(f.paths.skillsDirectory, ".update-lock"), { recursive: true });
		await put(f.paths.skillsDirectory, ".update-lock/journal.json", "retained");
		await expect(commitInstall(f.paths, snapshot, [item], true)).rejects.toThrow("do not discard the lock");
		expect(await readFile(join(f.paths.skillsDirectory, ".update-lock/journal.json"), "utf8")).toBe("retained");
	});
	it("never follows a symlinked installation target", async () => {
		const f = await fixture(); const snapshot = await manifest(f.paths, [f.skill]); const item = await staged(f);
		await symlink(f.repo, join(f.paths.skillsDirectory, "example"));
		await expect(commitInstall(f.paths, snapshot, [item], false)).rejects.toThrow("regular directory");
		expect(await readFile(join(f.repo, "LICENSE"), "utf8")).toContain("attribution");
	});
});

describe("update checks and immutable sync", () => {
	it("checks release commits, warns on moved tags, and retains the approved pin", async () => {
		const f = await fixture(); run(f.repo, "tag", "v1.0.0");
		const release: Release = { id: 1, tag: "v1.0.0", notes: "Release notes", url: "https://github.com/o/r/releases/tag/v1.0.0" };
		await manifest(f.paths, [{ ...f.skill, tracking: { kind: "release" }, release }]);
		vi.spyOn(sources, "latestRelease").mockResolvedValue(release);
		const second = await advance(f.repo); run(f.repo, "tag", "-f", "v1.0.0");
		const check = await checkUpdates(f.paths.manifestPath);
		expect(check.updates[0].next.ref).toBe(second);
		expect(check.updates[0].warnings.join()).toContain("tag moved");
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0].ref).toBe(f.first);
	});
	it("keeps a release policy when releases disappear instead of silently switching to a branch", async () => {
		const f = await fixture(); const release: Release = { id: 1, tag: "v1", notes: "", url: "https://github.com/o/r/releases/tag/v1" };
		await manifest(f.paths, [{ ...f.skill, tracking: { kind: "release" }, release }]);
		vi.spyOn(sources, "latestRelease").mockResolvedValue(undefined);
		const check = await checkUpdates(f.paths.manifestPath);
		expect(check.updates).toHaveLength(0); expect(check.failures[0]).toContain("approved pin was retained");
	});
	it("updates only the approved skill from a multi-skill source", async () => {
		const f = await fixture();
		await put(f.repo, "plugins/second/SKILL.md", skillText("second")); run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Second skill");
		const base = run(f.repo, "rev-parse", "HEAD");
		await manifest(f.paths, [{ ...f.skill, ref: base }, { ...f.skill, name: "second", skillPath: "plugins/second", ref: base }]);
		const updated = await advance(f.repo);
		expect(await interactiveUpdate(ui(["first"]), f.paths)).toContain("Installed 1");
		const skills = (await readSnapshot(f.paths.manifestPath)).manifest.skills;
		expect(skills.map((skill) => skill.ref)).toEqual([updated, base]);
		await expect(lstat(join(f.paths.skillsDirectory, "second"))).rejects.toMatchObject({ code: "ENOENT" });
	});
	it("checks branch commits without writing installed pins", async () => {
		const f = await fixture(); const snapshot = await manifest(f.paths, [f.skill]); const second = await advance(f.repo);
		const result = await checkUpdates(f.paths.manifestPath);
		expect(result.updates[0].next.ref).toBe(second);
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
		const review = await reviewCandidate(result.updates[0]);
		expect(review.commits).toContain("Updated resource"); expect(review.files).toContain("help.md");
	});
	it.each(["stale", "removed"])("rejects a %s skill path before presenting review or requesting approval", async (scenario) => {
		const f = await fixture();
		const initial = await manifest(f.paths, [f.skill]);
		await commitInstall(f.paths, initial, [await staged(f)], false);
		if (scenario === "removed") await rm(join(f.repo, f.skill.skillPath!), { recursive: true });
		await put(f.repo, "README.md", "Repository update\n");
		run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Update source");
		const skillPath = scenario === "stale" ? "example" : f.skill.skillPath!;
		const snapshot = await manifest(f.paths, [{ ...f.skill, skillPath }]);
		const context = ui(["first"]);
		const showReview = vi.fn();
		await expect(interactiveUpdate(context, f.paths, undefined, showReview)).rejects.toThrow(`${skillPath}/SKILL.md`);
		expect(context.previews).toEqual([]);
		expect(showReview).not.toHaveBeenCalled();
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toContain("Original");
	});
	it("reports an unchanged skill only when its entry exists in the candidate", async () => {
		const f = await fixture(); await manifest(f.paths, [f.skill]);
		await put(f.repo, "README.md", "Unrelated change\n");
		run(f.repo, "add", "."); run(f.repo, "commit", "-qm", "Update readme");
		const candidate = (await checkUpdates(f.paths.manifestPath)).updates[0];
		expect((await reviewCandidate(candidate)).files).toBe("No changes within this skill directory.");
	});
	it("reviews and installs a legacy update after its stale source path is corrected", async () => {
		const f = await fixture(); run(f.repo, "tag", "1.0.0");
		const second = await advance(f.repo); run(f.repo, "tag", "1.1.0");
		const { tracking: _tracking, ...legacy } = f.skill;
		await manifest(f.paths, [{ ...legacy, ref: "1.0.0", skillPath: "example" }]);
		const corrected = await manifest(f.paths, [{ ...legacy, ref: "1.0.0" }]);
		const candidate = (await checkUpdates(f.paths.manifestPath)).updates[0];
		expect((await reviewCandidate(candidate)).files).toContain("help.md");
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(corrected.raw);
		expect(await interactiveUpdate(ui(["first"]), f.paths)).toContain("Installed 1");
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0]).toMatchObject({ ref: "1.1.0", approvedCommit: second, skillPath: f.skill.skillPath });
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toBe("Updated resource");
	});
	it("installs the candidate reviewed even when upstream advances again", async () => {
		const f = await fixture(); const snapshot = await manifest(f.paths, [f.skill]); await commitInstall(f.paths, snapshot, [await staged(f)], false);
		const second = await advance(f.repo, "Reviewed version");
		const context = ui(["first"], true, () => advance(f.repo, "Unreviewed version").then(() => {}));
		expect(await interactiveUpdate(context, f.paths)).toContain("Installed 1");
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0].ref).toBe(second);
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toBe("Reviewed version");
	});
	it("warns on divergent branch history", async () => {
		const f = await fixture(); const second = await advance(f.repo); await manifest(f.paths, [{ ...f.skill, ref: second }]);
		run(f.repo, "reset", "--hard", f.first); await advance(f.repo, "Different branch");
		const candidate = (await checkUpdates(f.paths.manifestPath)).updates[0];
		expect((await reviewCandidate(candidate)).warnings.join()).toMatch(/diverged|not a fast-forward/);
	});
	it("requires approval before resolving an existing legacy tag into an installed pin", async () => {
		const f = await fixture(); run(f.repo, "tag", "1.0.0");
		const { tracking: _tracking, ...legacy } = f.skill;
		const snapshot = await manifest(f.paths, [{ ...legacy, ref: "1.0.0" }]);
		const moved = await advance(f.repo); run(f.repo, "tag", "-f", "1.0.0");
		await expect(syncSkills(f.paths, false)).rejects.toThrow("review and approve its initial immutable pin");
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
		const check = await checkUpdates(f.paths.manifestPath);
		expect(check.updates[0].next).toMatchObject({ ref: "1.0.0", approvedCommit: moved });
		expect(check.updates[0].warnings.join()).toContain("may differ from previously installed files");
		await interactiveUpdate(ui(["first"]), f.paths);
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0].approvedCommit).toBe(moved);
		expect(await syncSkills(f.paths, false)).toContain("Installed 1");
	});
	it("keeps legacy tag checks and pins their accepted commit", async () => {
		const f = await fixture(); run(f.repo, "tag", "1.0.0"); const second = await advance(f.repo); run(f.repo, "tag", "1.1.0");
		const { tracking: _tracking, ...legacy } = f.skill; await manifest(f.paths, [{ ...legacy, ref: "1.0.0" }]);
		const candidate = (await checkUpdates(f.paths.manifestPath)).updates[0];
		expect(candidate.next).toMatchObject({ ref: "1.1.0", approvedCommit: second });
	});
	it("syncs approved pins rather than the current branch head", async () => {
		const f = await fixture(); await manifest(f.paths, [f.skill]); await advance(f.repo);
		expect(await syncSkills(f.paths, false)).toContain("Installed 1");
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toContain("Original");
		expect(await intervalRemaining(f.paths)).toBeGreaterThan(0);
		expect(await syncSkills(f.paths, true)).toContain("Skipping");
	});
	it("cancels upgrades without changing pins or payloads", async () => {
		const f = await fixture(); const snapshot = await manifest(f.paths, [f.skill]); await advance(f.repo);
		expect(await interactiveUpdate(ui(["first"], false), f.paths)).toContain("cancelled");
		expect((await readSnapshot(f.paths.manifestPath)).raw).toBe(snapshot.raw);
	});
	it("reports one source's failure without hiding another source's update", async () => {
		const f = await fixture(); await advance(f.repo);
		await manifest(f.paths, [f.skill, { ...f.skill, name: "missing", source: join(f.root, "not-a-repo") }]);
		const result = await checkUpdates(f.paths.manifestPath);
		expect(result.updates).toHaveLength(1); expect(result.failures).toHaveLength(1);
	});
	it("does not silently sync legacy moving branch refs", async () => {
		const f = await fixture(); const { tracking: _tracking, ...legacy } = f.skill; await manifest(f.paths, [{ ...legacy, ref: "trunk" }]);
		await expect(syncSkills(f.paths, false)).rejects.toThrow("Legacy moving ref");
	});
});

describe("guided setup", () => {
	it("recommends a stable release and discovers the payload at the release commit, not branch HEAD", async () => {
		const f = await fixture(); run(f.repo, "tag", "v1.0.0"); await advance(f.repo);
		vi.spyOn(sources, "repositoryURL").mockReturnValue(f.repo);
		const release: Release = { id: 1, tag: "v1.0.0", notes: "Notes", url: "https://github.com/o/r/releases/tag/v1.0.0" };
		vi.spyOn(sources, "latestRelease").mockResolvedValue(release);
		const context = ui(["first", "first"]);
		await addSkills(context, "https://example.invalid/repo", f.paths);
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0]).toMatchObject({ ref: f.first, tracking: { kind: "release" }, release });
		expect(await readFile(join(f.paths.skillsDirectory, "example/resources/help.md"), "utf8")).toContain("Original");
	});
	it("allows branch tracking even when a release is recommended", async () => {
		const f = await fixture(); run(f.repo, "tag", "v1.0.0"); const second = await advance(f.repo);
		vi.spyOn(sources, "repositoryURL").mockReturnValue(f.repo);
		vi.spyOn(sources, "latestRelease").mockResolvedValue({ id: 1, tag: "v1.0.0", notes: "", url: "https://github.com/o/r/releases/tag/v1.0.0" });
		await addSkills(ui(["second", "first"]), "https://example.invalid/repo", f.paths);
		expect((await readSnapshot(f.paths.manifestPath)).manifest.skills[0]).toMatchObject({ ref: second, tracking: { kind: "branch", branch: "trunk" } });
	});
	it("chooses the default branch when releases are absent, without asking for a SHA", async () => {
		const f = await fixture(); vi.spyOn(sources, "repositoryURL").mockReturnValue(f.repo);
		const context = ui(["first", "first"]);
		expect(await addSkills(context, "https://example.invalid/repo", f.paths)).toContain("Installed 1");
		const installed = (await readSnapshot(f.paths.manifestPath)).manifest.skills[0];
		expect(installed).toMatchObject({ ref: f.first, tracking: { kind: "branch", branch: "trunk" } });
		expect(context.titles).toEqual(["How should this source be tracked?", "Choose skills to install globally"]);
		expect(context.previews[0]).toContain(f.first);
	});
	it.each([["cancel"], ["first", "cancel"]] as const)("cancels without creating global files: %j", async (...choices) => {
		const f = await fixture(); vi.spyOn(sources, "repositoryURL").mockReturnValue(f.repo);
		await addSkills(ui([...choices]), "https://example.invalid/repo", f.paths);
		await expect(lstat(f.paths.skillsDirectory)).rejects.toMatchObject({ code: "ENOENT" });
	});
	it("stages before final confirmation but writes nothing globally when declined", async () => {
		const f = await fixture(); vi.spyOn(sources, "repositoryURL").mockReturnValue(f.repo);
		expect(await addSkills(ui(["first", "first"], false), "https://example.invalid/repo", f.paths)).toContain("cancelled");
		await expect(lstat(f.paths.skillsDirectory)).rejects.toMatchObject({ code: "ENOENT" });
	});
	it("rejects print and RPC setup before contacting a source", async () => {
		const f = await fixture();
		for (const context of [{ ...ui([]), hasUI: false, mode: "print" }, { ...ui([]), mode: "rpc" }]) await expect(addSkills(context, "https://example.invalid/repo", f.paths)).rejects.toThrow("interactive Pi TUI");
	});
});
