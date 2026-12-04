import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { inspectionGitArgs, type PreparedPrAssist, type ProcessRunner } from "../../extensions/productivity/pr-assist/prepare.ts";
import type { Snapshot } from "../../orca/plugins/orca-review/review-format.mts";

export const baseSha = "a".repeat(40), headSha = "b".repeat(40), mergeSha = "c".repeat(40);
export const target = { owner: "example", repo: "app", number: 42, url: "https://github.com/example/app/pull/42" };
// REST pull + files endpoint shapes (not gh pr view's GraphQL-shaped fields).
export function prMetadata(changedFiles = 1) {
	return { number: 42, html_url: target.url, title: "Retry fixture", body: "Author-stated goal", user: { login: "author" }, state: "open", draft: false,
		changed_files: changedFiles, base: { repo: { full_name: "example/app" }, ref: "main", sha: baseSha },
		head: { repo: { full_name: "contributor/app" }, ref: "feature", sha: headSha } };
}
export function fileRecord(index = 0) { return { filename: `src/file-${index}.ts`, status: "modified", additions: 2, deletions: 1, patch: "DO_NOT_INCLUDE_PATCH" }; }
export function prepared(): PreparedPrAssist {
	return { target, observedAt: "2026-01-01T00:00:00.000Z", pr: { title: "Retry fixture", body: "Author-stated goal", author: "author", state: "open", draft: false, changedFiles: 1,
		base: { repository: "example/app", ref: "main", sha: baseSha }, head: { repository: "contributor/app", ref: "feature", sha: headSha } },
		files: [{ path: "src/file-0.ts", status: "modified", additions: 2, deletions: 1 }], fileCoverage: { complete: true, returned: 1, total: 1 },
		local: { mode: "remote-only", reason: "Synthetic unrelated cwd" }, limitations: [] };
}
export const diffId = "d".repeat(64);
export function pinnedSnapshot(): Snapshot {
	return { version: 1, scope: "pr", diffId, capturedAt: "2026-01-01T00:00:00.000Z",
		revision: { pr: target.url, base: baseSha, head: headSha, mergeBase: mergeSha }, comments: [],
		files: [{ path: "src/file-0.ts", status: "M", patch: "diff --git a/src/file-0.ts b/src/file-0.ts\n--- a/src/file-0.ts\n+++ b/src/file-0.ts\n@@ -1,2 +1,2 @@\n context\n-before\n+after\n" }] };
}
export type Scenario = { metadata?: unknown[]; pages?: Record<number, unknown>; failures?: Record<string, string>; ignoredReviewParent?: "tmp" | ".tmp"; git?: Record<string, { stdout?: string; code?: number }> };
export function fakeRunner(scenario: Scenario = {}) {
	const calls: Array<{ command: string; args: string[]; cwd: string; signal: AbortSignal; timeout: number; maxBuffer: number }> = [];
	let metadataReads = 0;
	const runner: ProcessRunner = async (command, args, options) => {
		calls.push({ command, args, ...options });
		const key = (command === "git" && args[0] === inspectionGitArgs[0] ? args.slice(inspectionGitArgs.length) : args).join(" ");
		if (scenario.failures?.[key]) throw new Error(scenario.failures[key]);
		if (command === "git") {
			const response = scenario.git?.[key];
			if (!response || response.code) throw new Error("Synthetic unavailable Git state");
			return response.stdout ?? "";
		}
		if (JSON.stringify(args.slice(0, 5)) !== JSON.stringify(["api", "--hostname", "github.com", "--method", "GET"])) throw new Error("Not an approved read-only request");
		if (args[5] === "repos/example/app/pulls/42") {
			const items = scenario.metadata ?? [prMetadata()];
			return JSON.stringify(items[Math.min(metadataReads++, items.length - 1)]);
		}
		const page = args[5]?.match(/^repos\/example\/app\/pulls\/42\/files\?per_page=100&page=([1-3])$/);
		if (!page) throw new Error("Unsupported request");
		return JSON.stringify(scenario.pages?.[Number(page[1])] ?? [fileRecord()]);
	};
	return { runner, calls };
}

/** Strict offline executable fixture exercising the actual execFile path/argv/cwd. */
export async function createAssistCliFixture(root: string, scenario: Scenario = {}) {
	const bin = path.join(root, "bin"), data = path.join(root, "assist-data.json"), log = path.join(root, "assist-calls.jsonl");
	await mkdir(bin, { recursive: true }); await writeFile(data, JSON.stringify({ metadata: [prMetadata()], ...scenario })); await writeFile(log, "");
	const script = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const command=path.basename(process.argv[1]), args=process.argv.slice(2);
const prefix=${JSON.stringify(inspectionGitArgs)};
if(command==="git" && args[0]===prefix[0] && JSON.stringify(args.slice(0,prefix.length))!==JSON.stringify(prefix)) { console.error("UNSAFE_GIT_PREFIX"); process.exit(1); }
const key=(command==="git" && args[0]===prefix[0] ? args.slice(prefix.length) : args).join(" ");
const data=JSON.parse(fs.readFileSync(process.env.PISE_ASSIST_DATA,"utf8"));
const prior=fs.readFileSync(process.env.PISE_ASSIST_LOG,"utf8").trim().split("\\n").filter(Boolean).map(line=>JSON.parse(line));
fs.appendFileSync(process.env.PISE_ASSIST_LOG,JSON.stringify({command,args,cwd:process.cwd()})+"\\n");
function fail(text){ console.error(text); process.exit(1); }
if(data.failures && data.failures[key]) fail(data.failures[key]);
if(command==="git") {
 if(args[0]===prefix[0] && args.length===prefix.length+4 && key.startsWith('check-ignore --quiet -- ')) {
  process.exit(data.ignoredReviewParent && args.at(-1).startsWith(data.ignoredReviewParent+'/orca-review/') ? 0 : 1);
 }
 const allowed=["rev-parse --show-toplevel","config --get remote.origin.url","remote get-url origin","config --get-regexp ^remote\\\\..*\\\\.(url|pushurl)$","rev-parse --verify HEAD","cat-file -e ${baseSha}^{commit}","cat-file -e ${headSha}^{commit}","merge-base ${baseSha} ${headSha}","status --porcelain=v1 --untracked-files=normal --ignore-submodules=none","ls-files -v -z"];
 if(!allowed.includes(key)) fail("UNEXPECTED_GIT_OPERATION: "+key);
 const value=data.git && data.git[key]; if(!value || value.code) fail("Synthetic unavailable Git state");
 process.stdout.write(value.stdout||"");
} else {
 if(JSON.stringify(args.slice(0,5))!==JSON.stringify(["api","--hostname","github.com","--method","GET"]) || args.length!==6) fail("UNEXPECTED_GH_OPERATION");
 if(args[5]==="repos/example/app/pulls/42") {
  const index=prior.filter(call=>call.command==="gh" && call.args[5]===args[5]).length;
  console.log(JSON.stringify(data.metadata[Math.min(index,data.metadata.length-1)]));
 } else {
  const page=args[5].match(/^repos\\/example\\/app\\/pulls\\/42\\/files\\?per_page=100&page=([1-3])$/);
  if(!page) fail("UNEXPECTED_GH_ENDPOINT");
  console.log(JSON.stringify(data.pages && data.pages[page[1]] || [${JSON.stringify(fileRecord())}]));
 }
}
`;
	for (const name of ["git", "gh"]) await writeFile(path.join(bin, name), script, { mode: 0o755 });
	return { env: { PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}`, PISE_ASSIST_DATA: data, PISE_ASSIST_LOG: log },
		async readCalls(): Promise<Array<{ command: string; args: string[]; cwd: string }>> { return (await readFile(log, "utf8")).trim().split("\n").filter(Boolean).map(line => JSON.parse(line)); } };
}
