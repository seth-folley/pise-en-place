import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { normalizeRemoteUrl } from "../../../src/shared/project-detection.ts";

// Git inspection must not lazily fetch objects, refresh the index, execute an
// FSMonitor hook/daemon, or substitute replacement objects for captured SHAs.
export const inspectionGitArgs = ["--no-lazy-fetch", "--no-optional-locks", "--no-replace-objects", "-c", "core.fsmonitor=false"];

export type PrTarget = { url: string; owner: string; repo: string; number: number };
export type PreparedPrAssist = {
	target: PrTarget;
	observedAt: string;
	pr: {
		title: string; body: string; author: string | null; state: string; draft: boolean; changedFiles: number;
		base: { repository: string; ref: string; sha: string };
		head: { repository: string | null; ref: string; sha: string };
	};
	files: Array<{ path: string; previousPath?: string; status: string; additions: number; deletions: number }>;
	fileCoverage: { complete: boolean; returned: number; total: number };
	local: { mode: "working-tree" | "git-objects" | "remote-only"; repositoryRoot?: string; head?: string; mergeBase?: string; reason: string };
	limitations: string[];
};
export type ProcessOptions = { cwd: string; signal: AbortSignal; timeout: number; maxBuffer: number };
export type ProcessRunner = (command: "git" | "gh", args: string[], options: ProcessOptions) => Promise<string>;
export class PreparationError extends Error {
	constructor(public readonly kind: "cancelled" | "timeout" | "overflow" | "unavailable" | "exit" | "json" | "shape" | "moving", message: string) { super(message); }
}
export function diagnostic(value: unknown): string {
	return String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 500);
}
const execFileAsync = promisify(execFile);
export const runProcess: ProcessRunner = async (command, args, options) => {
	try {
		const { stdout } = await execFileAsync(command, args, { ...options, encoding: "utf8" });
		return stdout;
	} catch (error) {
		const failure = error as { code?: string | number; killed?: boolean; stderr?: string };
		if (options.signal.aborted) throw new PreparationError("cancelled", "PR assistance preparation cancelled.");
		if (failure.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") throw new PreparationError("overflow", `${command} output exceeded the preparation limit.`);
		if (failure.killed) throw new PreparationError("timeout", `${command} timed out while preparing PR assistance.`);
		if (failure.code === "ENOENT") throw new PreparationError("unavailable", `${command} is unavailable; install/authenticate GitHub CLI and Git as needed.`);
		throw new PreparationError("exit", `${command} failed${failure.stderr ? `: ${diagnostic(failure.stderr)}` : "."}`);
	}
};
const ownerPattern = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const repoPattern = /^[a-z\d_.-]{1,100}$/i;
const shaPattern = /^[a-f\d]{40}$/i;
function validRepo(value: string): boolean { return repoPattern.test(value) && value !== "." && value !== ".."; }
export function parsePrUrl(raw: string): PrTarget {
	const invalid = () => new Error("Expected an HTTPS github.com/OWNER/REPO/pull/POSITIVE_INTEGER URL (optional /files or /commits).");
	// Check the raw path before URL normalizes dot segments, backslashes or encoded forms.
	if (/[\s\\\u0000-\u001f\u007f-\u009f]/.test(raw)) throw invalid();
	const match = raw.match(/^https:\/\/[^/?#]+(\/[^?#]*)(?:[?#].*)?$/i);
	const parts = match?.[1].match(/^\/([^/]+)\/([^/]+)\/pull\/([1-9]\d*)(?:\/(?:files|commits))?\/?$/);
	if (!parts || !ownerPattern.test(parts[1]) || !validRepo(parts[2])) throw invalid();
	let parsed: URL;
	try { parsed = new URL(raw); } catch { throw invalid(); }
	if (parsed.protocol !== "https:" || parsed.hostname !== "github.com" || parsed.username || parsed.password || parsed.port) throw invalid();
	const number = Number(parts[3]);
	if (!Number.isSafeInteger(number)) throw invalid();
	return { url: `https://github.com/${parts[1]}/${parts[2]}/pull/${number}`, owner: parts[1], repo: parts[2], number };
}
function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new PreparationError("shape", "GitHub returned an invalid object.");
	return value as Record<string, unknown>;
}
function text(value: unknown): string {
	if (typeof value !== "string") throw new PreparationError("shape", "GitHub returned a non-string field.");
	return value;
}
function nonempty(value: unknown): string {
	const result = text(value);
	if (!result.length) throw new PreparationError("shape", "GitHub returned an empty required field.");
	return result;
}
function count(value: unknown): number {
	if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new PreparationError("shape", "GitHub returned an invalid count.");
	return value;
}
function sha(value: unknown): string {
	const result = text(value);
	if (!shaPattern.test(result)) throw new PreparationError("shape", "GitHub returned an invalid commit SHA.");
	return result.toLowerCase();
}
function repository(value: unknown): string {
	const fullName = text(object(value).full_name), parts = fullName.split("/");
	if (parts.length !== 2 || !ownerPattern.test(parts[0]) || !validRepo(parts[1])) throw new PreparationError("shape", "GitHub returned an invalid repository identity.");
	return fullName;
}
function metadata(value: unknown, target: PrTarget): PreparedPrAssist["pr"] {
	const data = object(value), base = object(data.base), head = object(data.head);
	const baseRepo = repository(base.repo);
	if (data.number !== target.number || baseRepo.toLowerCase() !== `${target.owner}/${target.repo}`.toLowerCase() ||
		parsePrUrl(text(data.html_url)).url.toLowerCase() !== target.url.toLowerCase()) throw new PreparationError("shape", "GitHub returned a different PR identity.");
	if (typeof data.draft !== "boolean" || !["open", "closed"].includes(text(data.state))) throw new PreparationError("shape", "GitHub returned invalid PR state/draft fields.");
	return { title: text(data.title), body: data.body === null ? "" : text(data.body), author: data.user === null ? null : nonempty(object(data.user).login),
		state: text(data.state), draft: data.draft, changedFiles: count(data.changed_files),
		base: { repository: baseRepo, ref: nonempty(base.ref), sha: sha(base.sha) },
		head: { repository: head.repo === null ? null : repository(head.repo), ref: nonempty(head.ref), sha: sha(head.sha) } };
}
function filePage(value: unknown): PreparedPrAssist["files"] {
	if (!Array.isArray(value) || value.length > 100) throw new PreparationError("shape", "GitHub returned an invalid file page.");
	return value.map(item => {
		const data = object(item), status = nonempty(data.status);
		if (!["added", "removed", "modified", "renamed", "copied", "changed", "unchanged"].includes(status)) throw new PreparationError("shape", "GitHub returned an invalid file status.");
		return { path: nonempty(data.filename), ...(data.previous_filename === undefined ? {} : { previousPath: nonempty(data.previous_filename) }),
			status, additions: count(data.additions), deletions: count(data.deletions) };
	});
}
function json(raw: string): unknown {
	try { return JSON.parse(raw); } catch { throw new PreparationError("json", "GitHub returned invalid JSON; partial output was not used."); }
}

export async function preparePrAssist(cwd: string, target: PrTarget, signal: AbortSignal,
	options: { runner?: ProcessRunner; deadlineMs?: number } = {}): Promise<PreparedPrAssist> {
	const controller = new AbortController();
	const abort = () => controller.abort();
	signal.addEventListener("abort", abort, { once: true });
	if (signal.aborted) controller.abort();
	let expired = false;
	const deadline = setTimeout(() => { expired = true; controller.abort(); }, options.deadlineMs ?? 45_000);
	const check = () => {
		if (expired) throw new PreparationError("timeout", "PR assistance preparation exceeded its overall deadline.");
		if (controller.signal.aborted) throw new PreparationError("cancelled", "PR assistance preparation cancelled.");
	};
	const run = async (command: "gh" | "git", args: string[], at = cwd) => {
		check();
		try {
			const output = await (options.runner ?? runProcess)(command, command === "git" ? [...inspectionGitArgs, ...args] : args, { cwd: at, signal: controller.signal, timeout: 15_000, maxBuffer: 8 * 1024 * 1024 });
			check(); return output;
		} catch (error) { check(); throw error; }
	};
	const endpoint = `repos/${target.owner}/${target.repo}/pulls/${target.number}`;
	const api = async (path: string) => json(await run("gh", ["api", "--hostname", "github.com", "--method", "GET", path]));
	try {
		for (let attempt = 0; attempt < 2; attempt++) {
			const pr = metadata(await api(endpoint), target);
			const files: PreparedPrAssist["files"] = [], limitations: string[] = [];
			const seen = new Set<string>();
			for (let page = 1; page <= 3 && files.length < pr.changedFiles; page++) {
				try {
					const batch = filePage(await api(`${endpoint}/files?per_page=100&page=${page}`));
					const names = batch.map(file => file.path);
					if (new Set(names).size !== names.length || names.some(name => seen.has(name))) throw new PreparationError("shape", "Duplicate records in GitHub file inventory.");
					files.push(...batch); for (const name of names) seen.add(name);
					if (batch.length < 100) break;
				} catch (error) {
					check(); limitations.push(`File inventory incomplete: ${diagnostic(error instanceof Error ? error.message : error)}`); break;
				}
			}
			const after = metadata(await api(endpoint), target);
			if (pr.base.sha !== after.base.sha || pr.head.sha !== after.head.sha || pr.changedFiles !== after.changedFiles) {
				if (attempt === 0) continue;
				throw new PreparationError("moving", "PR changed while preparing; retry.");
			}
			const complete = limitations.length === 0 && files.length === pr.changedFiles;
			if (!complete && !limitations.length) limitations.push(`File inventory is partial or count disagrees: ${files.length} returned of ${pr.changedFiles} declared (at most 300 collected).`);
			if (pr.head.repository === null) limitations.push("The head repository is unavailable (for example, a deleted fork); the captured head SHA remains available.");
			limitations.push("Patches, source, discussion, and check results were not collected by this helper; inspect selected evidence on demand at the captured revisions.",
				"Revision stability was checked before/after pagination; the mutable files endpoint is not an immutable snapshot.");
			const observedAt = new Date().toISOString();
			let local: PreparedPrAssist["local"];
			try {
				const root = (await run("git", ["rev-parse", "--show-toplevel"])).trim();
				if (!root || /[\r\n\0]/.test(root)) throw new Error("Uncertain repository root");
				const remotes = await run("git", ["config", "--get-regexp", "^remote\\..*\\.(url|pushurl)$"], root);
				const identities = remotes.trim().split("\n").map(line => normalizeRemoteUrl(line.replace(/^\S+\s+/, ""))?.toLowerCase());
				const eligible = [pr.base.repository, pr.head.repository].filter((name): name is string => name !== null).map(name => `github.com:${name}`.toLowerCase());
				if (!identities.some(identity => identity && eligible.includes(identity))) throw new Error("Unrelated repository");
				const initialHead = sha((await run("git", ["rev-parse", "--verify", "HEAD"], root)).trim());
				for (const revision of [pr.base.sha, pr.head.sha]) await run("git", ["cat-file", "-e", `${revision}^{commit}`], root);
				const mergeBase = sha((await run("git", ["merge-base", pr.base.sha, pr.head.sha], root)).trim());
				const status = await run("git", ["status", "--porcelain=v1", "--untracked-files=normal", "--ignore-submodules=none"], root);
				const tracked = await run("git", ["ls-files", "-v", "-z"], root);
				const hiddenChanges = tracked.split("\0").some(record => record && /^[Sa-z]/.test(record));
				const head = sha((await run("git", ["rev-parse", "--verify", "HEAD"], root)).trim());
				const workingTree = !status.trim() && !hiddenChanges && initialHead === head && head === pr.head.sha;
				local = { mode: workingTree ? "working-tree" : "git-objects", repositoryRoot: root, head, mergeBase,
					reason: workingTree ? "Observed clean tree at captured PR head; revalidate before later working-tree reads." : "Repository matches and captured commits exist, but HEAD differs, the tree is dirty, or index flags can hide changes; use immutable Git object reads only." };
			} catch {
				check(); local = { mode: "remote-only", reason: "No verified matching local repository with the required commits/state; use remote revision-qualified evidence. Nothing was fetched or checked out." };
			}
			check();
			return { target, observedAt, pr, files, fileCoverage: { complete, returned: files.length, total: pr.changedFiles }, local, limitations };
		}
		throw new PreparationError("moving", "PR changed while preparing; retry.");
	} finally { clearTimeout(deadline); signal.removeEventListener("abort", abort); }
}
