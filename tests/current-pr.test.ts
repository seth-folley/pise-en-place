import { mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { Value } from "typebox/value";
import type { ExtensionAPI, ExtensionCommandContext, ExtensionToolContext, ToolDefinition } from "@earendil-works/pi-coding-agent";
import currentPr from "../extensions/productivity/current-pr.ts";
import { createPrCliFixture, type PrCliResponse } from "./fixtures/pr-cli.ts";

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.unstubAllEnvs(); });
async function setup(response: PrCliResponse = {}) {
	const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "current-pr-"))); cleanup.push(() => rm(root, { recursive: true, force: true }));
	const cli = await createPrCliFixture(root, response);
	for (const [key, value] of Object.entries({ ...cli.env, HOME: root, PI_CODING_AGENT_DIR: path.join(root, "agent") })) vi.stubEnv(key, value);
	let tool: ToolDefinition<any, any>;
	const commands = new Map<string, { handler: (args: string, ctx: ExtensionCommandContext) => Promise<void> }>();
	const sendMessage = vi.fn(), update = vi.fn();
	const api: Pick<ExtensionAPI, "registerTool" | "registerCommand" | "sendMessage" | "on"> = { on: () => () => {}, registerTool: value => { tool = value; }, registerCommand: (name, command) => { commands.set(name, command); }, sendMessage };
	currentPr(api as ExtensionAPI);
	const ctx = { cwd: root } as ExtensionToolContext;
	return { cli, root, tool: tool!, commands, sendMessage, ctx, update,
		async run(params: { branch?: string; includeBody?: boolean } = {}) {
			const result = await tool.execute("pr", params, undefined, update, ctx);
			expect(result.isError).toBe(false); expect(result.structuredContent).toBe(result.details);
			expect(Value.Check(tool.outputSchema!, result.structuredContent)).toBe(true);
			return result;
		},
	};
}

it("returns the existing PR lookup DTO alongside unchanged readable summary and progress", async () => {
	const s = await setup({ stderr: "Synthetic warning", pr: { number: 42, url: "https://example.invalid/pr/42", title: "Synthetic PR", state: "OPEN", author: { login: "author" }, headRefName: "feature", baseRefName: "main", commits: [{ oid: "fixture-oid" }] } });
	const result = await s.run();
	expect(result.details).toMatchObject({ found: true, repositoryRoot: s.root, branch: "synthetic-branch", stderr: "Synthetic warning", pr: { number: 42, commits: [{ oid: "fixture-oid" }] } });
	expect(result.content).toEqual([{ type: "text", text: "#42: Synthetic PR\nhttps://example.invalid/pr/42\nstate: OPEN\nbranch: feature -> main\nauthor: author\nreview: none\nmerge: unknown\nchecks: none\nlabels: none\nassignees: none\nreview requests: none" }]);
	expect(s.update).toHaveBeenCalledExactlyOnceWith({ content: [{ type: "text", text: "Looking up the GitHub PR for this branch..." }], details: {} });
	expect(s.tool.namespace).toMatchObject({ name: "pise", aliases: ["pise-en-place"] }); expect(s.tool.exposure).toBeUndefined();
	const calls = await s.cli.readCalls(); expect(calls.map(call => call.command)).toEqual(["git", "git", "gh"]);
	expect(calls.every(call => call.cwd === s.root)).toBe(true); expect(calls[2].args.slice(0, 4)).toEqual(["pr", "view", "synthetic-branch", "--json"]);
});

it("keeps PR bodies opt-in in both the query and result", async () => {
	const s = await setup({ pr: { number: 42, title: "Fixture", body: "PRIVATE_OPT_IN_BODY" } });
	const omitted = await s.run(); expect(omitted.details.pr.body).toBeUndefined(); expect(JSON.stringify(omitted)).not.toContain("PRIVATE_OPT_IN_BODY");
	expect((await s.cli.readCalls()).at(-1)!.args[4].split(",")).not.toContain("body");
	const included = await s.run({ includeBody: true }); expect(included.details.pr.body).toBe("PRIVATE_OPT_IN_BODY");
	expect(included.content[0]).toMatchObject({ text: expect.stringContaining("PRIVATE_OPT_IN_BODY") });
	expect((await s.cli.readCalls()).at(-1)!.args[4].split(",")).toContain("body");
});

it("preserves explicit branch trimming and passes shell metacharacters as one literal argument", async () => {
	const s = await setup(); const branch = "feature/name; $(not-a-command)";
	expect((await s.run({ branch: `  ${branch}  ` })).details.branch).toBe(branch);
	const calls = await s.cli.readCalls(); expect(calls.map(call => call.command)).toEqual(["git", "gh"]); expect(calls[1].args[2]).toBe(branch);
});

it.each([
	{ response: { rootError: "synthetic not a git repository" }, error: "Not inside a git repository", commands: ["git"] },
	{ response: { branchError: "synthetic branch error" }, error: "Unable to determine current branch", commands: ["git", "git"] },
	{ response: { branch: "" }, error: "Current checkout is detached", commands: ["git", "git"] },
	{ response: { error: "synthetic no pull requests" }, error: "synthetic no pull requests", commands: ["git", "git", "gh"] },
	{ response: { raw: "{", stderr: "synthetic parse warning" }, error: "gh returned invalid JSON", commands: ["git", "git", "gh"] },
])("keeps lookup failures as found:false data without inventing a thrown-error contract ($error)", async ({ response, error, commands }) => {
	const s = await setup(response); const result = await s.run();
	expect(result.details).toMatchObject({ found: false, error: expect.stringContaining(error) }); expect(result.details.pr).toBeUndefined();
	expect(result.content[0]).toMatchObject({ text: expect.stringContaining("No GitHub PR found") });
	expect((await s.cli.readCalls()).map(call => call.command)).toEqual(commands);
	if (response.stderr) expect(result.details.stderr).toBe(response.stderr);
});

it("leaves /pr as the same readable custom message, not a new structured tool wrapper", async () => {
	const s = await setup(); await s.commands.get("pr")!.handler("", s.ctx as unknown as ExtensionCommandContext);
	expect(s.sendMessage).toHaveBeenCalledExactlyOnceWith({ customType: "pr", content: expect.stringContaining("#42: Synthetic PR"), display: true, details: expect.objectContaining({ found: true }) });
});

it("declares only existing lookup envelope fields while allowing gh's nested JSON metadata", async () => {
	const s = await setup(); const output = (await s.run()).details;
	expect(Value.Check(s.tool.outputSchema!, { ...output, token: "not-a-lookup-field" })).toBe(false);
	expect(Value.Check(s.tool.outputSchema!, { ...output, pr: { futureMetadata: [{ nested: true }] } })).toBe(true);
	expect(Value.Check(s.tool.outputSchema!, { ...output, pr: "not an object" })).toBe(false);
});
