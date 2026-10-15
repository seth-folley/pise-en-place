import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface PrCliResponse {
	branch?: string;
	rootError?: string;
	branchError?: string;
	pr?: unknown;
	raw?: string;
	error?: string;
	stderr?: string;
}
export interface PrCliCall { command: string; args: string[]; cwd: string }

/** Real child-process calls, but only these fixture executables; no real git/gh or network. */
export async function createPrCliFixture(root: string, response: PrCliResponse = {}) {
	const bin = path.join(root, "bin"), data = path.join(root, "pr-response.json"), calls = path.join(root, "pr-calls.jsonl");
	await mkdir(bin, { recursive: true });
	await writeFile(data, JSON.stringify(response)); await writeFile(calls, "");
	const script = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const command = path.basename(process.argv[1]), args = process.argv.slice(2);
const response = JSON.parse(fs.readFileSync(process.env.PISE_TEST_PR_DATA, "utf8"));
fs.appendFileSync(process.env.PISE_TEST_PR_CALLS, JSON.stringify({command,args,cwd:process.cwd()}) + "\\n");
function fail(message) { console.error(message); process.exit(1); }
if (command === "git") {
  if (args.join(" ") === "rev-parse --show-toplevel") {
    if (response.rootError) fail(response.rootError);
    console.log(process.cwd());
  } else if (args.join(" ") === "branch --show-current") {
    if (response.branchError) fail(response.branchError);
    console.log(response.branch ?? "synthetic-branch");
  } else fail("Unsupported synthetic git operation");
} else {
  if (args[0] !== "pr" || args[1] !== "view" || args[3] !== "--json") fail("Not a read-only PR lookup");
  if (response.error) fail(response.error);
  if (response.stderr) console.error(response.stderr);
  if (response.raw !== undefined) console.log(response.raw);
  else {
    const pr = response.pr ?? {number:42,url:"https://example.invalid/pr/42",title:"Synthetic PR",state:"OPEN",isDraft:false,headRefName:"synthetic-branch",baseRefName:"main"};
    const selected = Object.fromEntries(Object.entries(pr).filter(([key]) => args[4].split(",").includes(key)));
    console.log(JSON.stringify(selected));
  }
}
`;
	for (const command of ["git", "gh"]) await writeFile(path.join(bin, command), script, { mode: 0o755 });
	return {
		env: { PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}`, PISE_TEST_PR_DATA: data, PISE_TEST_PR_CALLS: calls },
		setResponse: (next: PrCliResponse) => writeFile(data, JSON.stringify(next)),
		async readCalls(): Promise<PrCliCall[]> { return (await readFile(calls, "utf8")).trim().split("\n").filter(Boolean).map(line => JSON.parse(line)); },
	};
}
