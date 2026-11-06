import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { commitPattern, type Release } from "./types.ts";

export function clean(value: string): string {
	return value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
}

export function repositoryURL(input: string): string {
	let url: URL;
	try { url = new URL(input); } catch { throw new Error("Provide an HTTPS Git repository URL"); }
	if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || /[\s\x00-\x1f]/.test(input)) throw new Error("Provide an HTTPS repository URL without credentials, query, or fragment");
	url.pathname = url.pathname.replace(/\/+$/, "").replace(/\.git$/, "");
	if (!url.pathname || url.pathname === "/") throw new Error("Repository URL is missing a path");
	if (url.hostname === "github.com" && !/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(url.pathname)) throw new Error("Use the GitHub repository URL, not a file or branch URL");
	return url.toString().replace(/\/$/, "");
}

export function githubRepository(source: string): string | undefined {
	return source.replace(/\.git$/, "").match(/^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/?$/)?.[1];
}

const gitEnvironment = () => ({
	...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
	GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0",
	GIT_ALLOW_PROTOCOL: "https:ssh:file", GIT_LFS_SKIP_SMUDGE: "1",
});

export async function git(args: string[], cwd?: string, timeout = 10_000, allowedCodes: number[] = []): Promise<Buffer> {
	// Never let the current project's .git/config influence remote resolution.
	const isolated = cwd ? undefined : await mkdtemp(join(tmpdir(), "skillz-git-"));
	try { return await new Promise<Buffer>((resolve, reject) => {
		execFile("git", ["-c", "core.hooksPath=/dev/null", "-c", "protocol.ext.allow=never", "-c", "fetch.fsckObjects=true", ...args], {
			cwd: cwd ?? isolated, env: gitEnvironment(), timeout, maxBuffer: 64 * 1024 * 1024, encoding: "buffer",
		}, (error, stdout, stderr) => {
			if (error && !allowedCodes.includes(Number(error.code))) reject(new Error(`Git ${args[0]} failed${error.killed ? " (timeout or output limit)" : ""}: ${clean(stderr.toString()).slice(0, 500) || error.message}`));
			else resolve(stdout);
		});
	}); } finally { if (isolated) await rm(isolated, { recursive: true, force: true }); }
}

export async function defaultBranch(source: string): Promise<string> {
	const output = (await git(["ls-remote", "--symref", source, "HEAD"])).toString();
	const branch = output.match(/^ref: refs\/heads\/(.+)\tHEAD$/m)?.[1];
	if (!branch) throw new Error("Unable to determine the repository's default branch");
	return branch;
}

export async function resolveRemote(source: string, ref: string): Promise<string> {
	if (commitPattern.test(ref)) return ref;
	if (!ref || ref.startsWith("-") || /[\s\x00-\x1f]/.test(ref)) throw new Error("Invalid Git ref");
	const output = (await git(["ls-remote", source, ref, `${ref}^{}`])).toString();
	const refs = new Map(output.trim().split("\n").filter(Boolean).map((line) => {
		const [sha, name] = line.split(/\s+/); return [name, sha];
	}));
	const sha = refs.get(`${ref}^{}`) ?? refs.get(ref);
	if (!sha || !commitPattern.test(sha)) throw new Error(`Remote ref not found: ${ref}`);
	return sha;
}

export type FetchJSON = (path: string) => Promise<unknown>;
export const githubJSON: FetchJSON = async (path) => {
	const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
	const response = await fetch(`https://api.github.com/${path}`, {
		headers: { Accept: "application/vnd.github+json", "User-Agent": "pise-en-place-skillz", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
		signal: AbortSignal.timeout(10_000), redirect: "error",
	});
	if (!response.ok) throw Object.assign(new Error(`GitHub API returned ${response.status}; check access, connectivity, and rate limits`), { status: response.status });
	const text = await response.text();
	if (text.length > 2 * 1024 * 1024) throw new Error("GitHub response exceeds size limit");
	return JSON.parse(text);
};

export async function latestRelease(source: string, request: FetchJSON = githubJSON): Promise<Release | undefined> {
	const repository = githubRepository(source);
	if (!repository) return undefined;
	let data: any;
	try { data = await request(`repos/${repository}/releases/latest`); }
	catch (error) {
		if ((error as { status?: number }).status !== 404) throw error;
		// A second successful request distinguishes no stable release from inaccessible repositories.
		const releases = await request(`repos/${repository}/releases?per_page=1`);
		if (!Array.isArray(releases) || releases.some((r) => !r?.draft && !r?.prerelease)) throw new Error("Unable to resolve the latest stable release");
		return undefined;
	}
	if (!data || !Number.isInteger(data.id) || typeof data.tag_name !== "string" || !data.tag_name || data.draft !== false || data.prerelease !== false) throw new Error("Invalid stable release response");
	return { id: data.id, tag: data.tag_name, url: `https://github.com/${repository}/releases/tag/${encodeURIComponent(data.tag_name)}`, notes: clean(typeof data.body === "string" ? data.body : "").slice(0, 12_000) };
}

export type TreeEntry = { mode: string; type: string; object: string; path: string };
export class Repository {
	constructor(readonly directory: string, readonly commit: string) {}
	async text(args: string[]): Promise<string> { return (await git(args, this.directory)).toString(); }
	async entries(): Promise<TreeEntry[]> {
		const data = await this.text(["ls-tree", "-rz", "--full-tree", this.commit]);
		const entries = data.split("\0").filter(Boolean).map((line) => {
			const tab = line.indexOf("\t");
			const [mode, type, object] = line.slice(0, tab).split(" ");
			return { mode, type, object, path: line.slice(tab + 1) };
		});
		if (entries.length > 20_000) throw new Error("Repository exceeds the 20,000-file discovery limit");
		return entries;
	}
	blob(object: string): Promise<Buffer> { return git(["cat-file", "blob", object], this.directory); }
}

export async function withRepository<T>(source: string, ref: string, work: (repository: Repository) => Promise<T>, historyDepth = 1): Promise<T> {
	const directory = await mkdtemp(join(tmpdir(), "skillz-source-"));
	try {
		await git(["init", "--bare", "--quiet", "--template=", directory]);
		await git(["fetch", "--quiet", `--depth=${historyDepth}`, "--no-tags", "--no-recurse-submodules", "--", source, ref], directory, 60_000);
		const commit = (await git(["rev-parse", "--verify", "FETCH_HEAD^{commit}"], directory)).toString().trim();
		if (!commitPattern.test(commit) || (commitPattern.test(ref) && commit !== ref)) throw new Error("Fetched commit does not match the approved revision");
		return await work(new Repository(directory, commit));
	} finally { await rm(directory, { recursive: true, force: true }); }
}
