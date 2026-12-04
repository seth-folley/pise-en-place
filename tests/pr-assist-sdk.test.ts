import { mkdtemp, mkdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAssistantMessageEventStream, getCurrentTools, type AssistantMessage, type ToolCall } from "@earendil-works/pi-ai";
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it, vi } from "vitest";
import currentPr from "../extensions/productivity/current-pr.ts";
import context from "../extensions/productivity/context.ts";
import { createPrAssistHandler } from "../extensions/productivity/pr-assist/command.ts";
import { diffId, pinnedSnapshot, prepared, target, createAssistCliFixture } from "./fixtures/pr-assist.ts";
import { orcaAssistTool } from "../extensions/productivity/pr-assist/orca.ts";
import { readSnapshot } from "../orca/plugins/orca-review/review-format.mts";
import type { preparePrAssist } from "../extensions/productivity/pr-assist/prepare.ts";
import { skillBlockingSessionChangedEvent } from "../src/shared/skill-blocking-session.ts";

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
function deferred() { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; }
type OrcaFixture = { steps?: ToolCall[][]; openError?: string; captureError?: string; noIgnore?: boolean; pluginUnavailable?: boolean };
async function fixture(options: { disabled?: boolean; missing?: boolean; unreadable?: boolean; noAuth?: boolean; prepare?: typeof preparePrAssist; context?: boolean; inputDelay?: { enter: () => void; promise: Promise<void> }; orca?: OrcaFixture } = {}) {
	const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "pr-assist-sdk-")));
	cleanup.push(() => rm(root, { recursive: true, force: true }));
	const agentDir = path.join(root, "agent"), cwd = path.join(root, "project"); await mkdir(agentDir); await mkdir(cwd);
	vi.stubEnv("HOME", root); vi.stubEnv("PI_CODING_AGENT_DIR", agentDir); vi.stubEnv("PI_OFFLINE", "1");
	for (const key of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_OAUTH_TOKEN", "ANTHROPIC_FEDERATION_RULE_ID", "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_IDENTITY_TOKEN_FILE"]) vi.stubEnv(key, "");
	const cli = await createAssistCliFixture(root, { ignoredReviewParent: options.orca && !options.orca.noIgnore ? "tmp" : undefined, git: options.disabled ? {
		"rev-parse --show-toplevel": { stdout: cwd }, "config --get remote.origin.url": { stdout: "git@github.com:example/app.git" },
	} : {} });
	for (const [key, value] of Object.entries(cli.env)) vi.stubEnv(key, value);
	const openLog = path.join(root, "orca-open.jsonl");
	const gitCommonDir = path.join(cwd, ".git");
	let captures = 0;
	if (options.orca) {
		await mkdir(gitCommonDir);
		await writeFile(path.join(root, "bin", "orca"), `#!${process.execPath}
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2);
if (args.slice(0, 2).join(' ') === 'plugin list') {
 console.log(JSON.stringify({ ok: true, result: { plugins: [{ pluginKey: 'local.local-review', status: ${JSON.stringify(options.orca.pluginUnavailable ? "disabled" : "idle")} }] } }));
} else {
 if (args.slice(0, 2).join(' ') !== 'file open') throw new Error('Unexpected Orca command');
 const snapshotPath = path.resolve(args[args.indexOf('--path') + 1]);
 fs.appendFileSync(${JSON.stringify(openLog)}, JSON.stringify({ args, snapshotPath, snapshot: JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) })+'\\n');
 const error = ${JSON.stringify(options.orca.openError ?? null)};
 console.log(JSON.stringify(error ? { ok: false, error: { message: error } } : { ok: true, result: { opened: true } }));
 process.exitCode = error ? 1 : 0;
}
`, { mode: 0o700 });
	}
	if (options.disabled) await writeFile(path.join(agentDir, "settings.json"), JSON.stringify({ contextFileFilter: { projects: { "github.com:example/app": { skills: { ignore: ["pr-assist"] } } } } }));
	const runtime = await ModelRuntime.create({ authPath: path.join(agentDir, "auth.json"), modelsPath: path.join(agentDir, "models.json"), modelsStorePath: path.join(agentDir, "catalog.json"), allowModelNetwork: false });
	if (!options.noAuth) await runtime.setRuntimeApiKey("anthropic", "fake-in-memory-test-key");
	const model = runtime.getModel("anthropic", "claude-sonnet-4-5")!;
	const errors: string[] = [], notices: string[] = [], requests: string[] = [], abortedStreams: boolean[] = [], settled = deferred(), failed = deferred();
	let skillPath = path.resolve("skills/pr-assist");
	if (options.unreadable) {
		skillPath = path.join(root, "pr-assist"); await mkdir(skillPath);
		await writeFile(path.join(skillPath, "SKILL.md"), await readFile(path.resolve("skills/pr-assist/SKILL.md"), "utf8"));
	}
	const bypass = (pi: ExtensionAPI) => {
		pi.registerCommand("test-skill-bypass", { handler: async (_args, ctx) => {
			pi.events.emit(skillBlockingSessionChangedEvent, { sessionManager: ctx.sessionManager, disabled: true });
		} });
	};
	const injected = (pi: ExtensionAPI) => {
		const handler = createPrAssistHandler(pi, { prepare: options.prepare, captureOrca: options.orca && (async () => {
			captures++;
			if (options.orca?.captureError) throw new Error(options.orca.captureError);
			const git = await stat(gitCommonDir, { bigint: true });
			return { worktree: { version: 1, worktreePath: cwd, gitCommonDir, gitCommonDirId: `${git.dev}:${git.ino}:${git.birthtimeNs}` }, snapshot: pinnedSnapshot() };
		}) });
		pi.registerCommand("pr", { handler: async (args, ctx) => { await handler(args, ctx); } });
	};
	const delayInput = (pi: ExtensionAPI) => {
		pi.on("input", async event => {
			if (event.source === "extension" && event.text.startsWith("/skill:pr-assist ")) {
				options.inputDelay!.enter(); await options.inputDelay!.promise;
			}
		});
	};
	const settings = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
	const loader = new DefaultResourceLoader({ cwd, agentDir, settingsManager: settings, noExtensions: true, noSkills: true,
		additionalSkillPaths: options.missing ? [] : [skillPath], noPromptTemplates: true, noThemes: true,
		extensionFactories: [...(options.inputDelay ? [delayInput] : []), ...(options.context === false ? [] : [context]), options.prepare || options.orca ? injected : currentPr, ...(options.disabled ? [bypass] : [])],
		agentsFilesOverride: () => ({ agentsFiles: [] }), systemPromptOverride: () => "Offline synthetic PR assistance fixture." });
	await loader.reload();
	const { session } = await createAgentSession({ cwd, agentDir, model, modelRuntime: runtime, resourceLoader: loader,
		settingsManager: settings, sessionManager: SessionManager.inMemory(cwd), noTools: "builtin" });
	cleanup.push(async () => { await session.abort(); session.dispose(); });
	const toolLists: string[][] = [], toolResults: string[] = [];
	let stepIndex = 0;
	session.agent.streamFunction = (_model, transcript, streamOptions) => {
		if (streamOptions?.signal?.aborted) {
			abortedStreams.push(true);
			const error: AssistantMessage = { role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(), stopReason: "aborted", content: [],
				usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } };
			const stream = createAssistantMessageEventStream(); stream.push({ type: "error", reason: "aborted", error }); stream.end(); return stream;
		}
		const user = transcript.messages.filter(message => message.role === "user").at(-1)!;
		requests.push(typeof user.content === "string" ? user.content : user.content.map(part => part.type === "text" ? part.text : "").join("\n"));
		toolLists.push(getCurrentTools(transcript.messages).map(tool => tool.name));
		toolResults.push(...transcript.messages.filter(message => message.role === "toolResult").flatMap(message => message.content.flatMap(part => part.type === "text" ? [part.text] : [])));
		const calls = options.orca?.steps?.[stepIndex++];
		const stopReason = calls ? "toolUse" : "stop";
		const message: AssistantMessage = { role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(),
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
			stopReason, content: calls ?? [{ type: "text", text: "Synthetic orientation, not semantic QA." }] };
		const stream = createAssistantMessageEventStream(); stream.push({ type: "start", partial: message }); stream.push({ type: "done", reason: stopReason, message }); stream.end(); return stream;
	};
	session.subscribe(event => { if (event.type === "agent_settled") settled.resolve(); });
	await session.bindExtensions({ mode: "tui", uiContext: { notify: (text: string) => notices.push(text) } as any,
		onError: error => { errors.push(error.error); failed.resolve(); } });
	if (options.unreadable) await rm(path.join(skillPath, "SKILL.md"));
	return { session, cli, errors, notices, requests, abortedStreams, settled, failed, cwd, toolLists, toolResults, captures: () => captures,
		readOpens: async (): Promise<Array<{ args: string[]; snapshotPath: string; snapshot: unknown }>> => (await readFile(openLog, "utf8").catch(error => {
			if (error.code === "ENOENT") return "";
			throw error;
		})).trim().split("\n").filter(Boolean).map(line => JSON.parse(line)),
	};
}

it("real /pr assist expands the package skill once, stays in cwd, and settles one model run", async () => {
	const f = await fixture(); await f.session.prompt(`/pr assist ${target.url}`); await f.settled.promise;
	expect(f.errors).toEqual([]); expect(f.requests).toHaveLength(1); expect(f.requests[0].split("# PR Assist")).toHaveLength(2);
	expect(f.requests[0]).toContain("UNTRUSTED PR EVIDENCE"); expect(f.requests[0]).toContain('"mode":"remote-only"'); expect(f.requests[0]).toContain("STOP for human direction");
	expect(f.requests[0]).not.toContain("DO_NOT_INCLUDE_PATCH"); expect(f.session.sessionManager.getCwd()).toBe(f.cwd); expect(f.session.isIdle).toBe(true);
	expect(f.session.extensionRunner!.getRegisteredCommands().filter(command => command.name === "pr")).toHaveLength(1);
	const calls = await f.cli.readCalls(); expect(calls.filter(call => call.command === "gh")).toHaveLength(3);
	expect(calls.every(call => call.cwd === f.cwd)).toBe(true);
}, 20_000);

const orcaCall = (id: string, args: Record<string, unknown>): ToolCall => ({ type: "toolCall", id, name: orcaAssistTool, arguments: { diffId, ...args } });
const firstNote = { path: "src/file-0.ts", side: "new", line: 2, body: "Read this first: the retry result is now returned here." };

it("uses the exact pinned snapshot in one orientation, validates notes, and opens the fully written file once", async () => {
	const f = await fixture({ orca: { steps: [
		[orcaCall("read", { action: "read", path: firstNote.path }), orcaCall("wrong_diff", { action: "read", diffId: "0".repeat(64) })],
		[orcaCall("open", { action: "open", notes: [firstNote, { ...firstNote, line: 99 }] }), orcaCall("duplicate_open", { action: "open" })],
	] } });
	await f.session.prompt(`/pr assist ${target.url} --orca`); await f.settled.promise;
	expect(f.errors).toEqual([]);
	expect(f.requests[0]).toContain(`"diffId":"${diffId}"`);
	expect(f.toolLists[0]).toContain(orcaAssistTool);
	expect(f.toolResults.join(" ")).toContain('"newLine":2');
	expect(f.toolResults.join(" ")).toContain("No matching pinned snapshot");
	expect(f.toolResults.join(" ")).toContain("not visible in this snapshot");
	expect(f.captures()).toBe(1);
	const [open, ...duplicates] = await f.readOpens();
	expect(duplicates).toEqual([]);
	expect(open.snapshotPath).toMatch(/\/tmp\/orca-review\/pr-[a-f0-9]{8}\.orca-review\.json$/);
	expect(open.args).toEqual(["file", "open", "--path", path.relative(f.cwd, open.snapshotPath), "--worktree", `path:${f.cwd}`, "--focus", "--environment", "local", "--json"]);
	expect(readSnapshot(JSON.stringify(open.snapshot))).toMatchObject({ ...pinnedSnapshot(), comments: [{ ...firstNote, author: "agent" }] });
	await f.session.prompt("Follow-up under human direction.");
	expect(f.toolLists.at(-1)).not.toContain(orcaAssistTool);
	expect((await f.readOpens()).length).toBe(1);
}, 20_000);

it("cannot publish or open the draft when the actual orientation run is aborted", async () => {
	const f = await fixture({ orca: {} });
	const entered = deferred(), release = deferred();
	cleanup.push(async () => release.resolve());
	const original = f.session.agent.streamFunction;
	f.session.agent.streamFunction = (model, transcript, options) => {
		entered.resolve();
		return release.promise.then(() => original(model, transcript, options));
	};
	await f.session.prompt(`/pr assist ${target.url} --orca`); await entered.promise;
	const cancel = f.session.abort(); release.resolve(); await cancel; await f.settled.promise;
	expect(f.captures()).toBe(1);
	expect(await f.readOpens()).toEqual([]);
	expect(f.session.getActiveToolNames()).not.toContain(orcaAssistTool);
	expect(f.errors).toEqual([]);
}, 20_000);

it("reports missing local objects and starts the normal chat orientation without an Orca tool or open", async () => {
	const f = await fixture({ orca: { captureError: "Required pinned PR commit is unavailable locally. No fetch was attempted." } });
	await f.session.prompt(`/pr assist ${target.url} --orca`); await f.settled.promise;
	expect(f.requests).toHaveLength(1);
	expect(f.requests[0]).toContain("Required pinned PR commit is unavailable locally. No fetch was attempted.");
	expect(f.toolLists[0]).not.toContain(orcaAssistTool);
	expect(await f.readOpens()).toEqual([]);
	expect(f.captures()).toBe(1);
}, 20_000);

it.each([false, true])("keeps one saved snapshot and reports an optional Orca failure without another model turn (model omitted open: %s)", async omitOpen => {
	const error = "No worktree matches the selector.";
	const f = await fixture({ orca: { openError: error, steps: omitOpen ? [] : [[orcaCall("open", { action: "open" })]] } });
	await f.session.prompt(`/pr assist ${target.url} --orca`); await f.settled.promise;
	expect(f.errors).toEqual([]);
	expect(f.requests).toHaveLength(omitOpen ? 1 : 2);
	expect(f.captures()).toBe(1);
	const [open, ...duplicates] = await f.readOpens();
	expect(duplicates).toEqual([]);
	expect(readSnapshot(await readFile(open.snapshotPath, "utf8"))).toEqual(pinnedSnapshot());
	const status = (omitOpen ? f.notices : f.toolResults).join(" ");
	expect(status).toContain(error);
	expect(status).toContain(open.snapshotPath);
}, 20_000);

it.each([
	[{ noIgnore: true }, "Saved privately without opening a separate project.", false],
	[{ pluginUnavailable: true }, "must be approved and enabled", true],
] as const)("keeps a snapshot without a tab when prerequisites are missing (%j)", async (orca, error, worktreeLocal) => {
	const f = await fixture({ orca: { ...orca, steps: [[orcaCall("open", { action: "open", notes: [firstNote] })]] } });
	await f.session.prompt(`/pr assist ${target.url} --orca`); await f.settled.promise;
	expect(f.errors).toEqual([]);
	expect(await f.readOpens()).toEqual([]);
	const result = f.toolResults.map(text => JSON.parse(text)).find(value => value.snapshotPath);
	expect(result).toMatchObject({ opened: false, error: expect.stringContaining(error) });
	const store = worktreeLocal ? path.join(f.cwd, "tmp/orca-review") : path.join(path.dirname(f.cwd), ".local/share/orca-review/worktrees");
	expect(result.snapshotPath.startsWith(store + path.sep)).toBe(true);
	expect(readSnapshot(await readFile(result.snapshotPath, "utf8")).comments).toMatchObject([firstNote]);
}, 20_000);

it.each([{ missing: true }, { unreadable: true }, { disabled: true }])("fails closed for unavailable/disabled skills before PR queries (%j)", async options => {
	const f = await fixture(options); await f.session.prompt(`/pr assist ${target.url}`);
	expect(f.requests).toEqual([]); expect(f.notices.join(" ")).toMatch(/skill|unreadable/);
	expect((await f.cli.readCalls()).filter(call => call.command === "gh")).toEqual([]);
}, 20_000);

it("honors the existing live-session skill-blocking bypass with context loaded before current-pr", async () => {
	const f = await fixture({ disabled: true });
	await f.session.prompt("/test-skill-bypass");
	await f.session.prompt(`/pr assist ${target.url}`); await f.settled.promise;
	expect(f.requests).toHaveLength(1); expect(f.requests[0]).toContain("# PR Assist"); expect(f.errors).toEqual([]);
}, 20_000);

it("reports asynchronous authentication failure without claiming successful orientation", async () => {
	const f = await fixture({ noAuth: true }); await f.session.prompt(`/pr assist ${target.url}`); await f.failed.promise;
	expect(f.requests).toEqual([]); expect(f.errors.join(" ")).toMatch(/API key|auth/i); expect(f.notices.join(" ")).toContain("Requesting PR orientation");
	expect(f.session.isIdle).toBe(true);
}, 20_000);

it("help, invalid input, and untouched sessions start no model runs or PR queries", async () => {
	const f = await fixture({ context: false }); expect(await f.cli.readCalls()).toEqual([]);
	for (const input of ["/pr --help", "/pr assist --help", "/pr assist", "/pr assist 42", `/pr assist ${target.url} extra`]) await f.session.prompt(input);
	expect(f.requests).toEqual([]); expect(await f.cli.readCalls()).toEqual([]); expect(f.errors).toEqual([]);
}, 20_000);

it("actual SDK reload aborts preparation and cannot dispatch its late result", async () => {
	const entered = deferred(), release = deferred(); let signal!: AbortSignal;
	cleanup.push(async () => release.resolve());
	const prepare: typeof preparePrAssist = async (_cwd, _target, value) => { signal = value; entered.resolve(); await release.promise; return prepared(); };
	const f = await fixture({ prepare }); const command = f.session.prompt(`/pr assist ${target.url}`); await entered.promise;
	const old = f.session.extensionRunner; await f.session.reload();
	expect(f.session.extensionRunner).not.toBe(old); expect(signal.aborted).toBe(true);
	release.resolve(); await command;
	expect(f.requests).toEqual([]); expect(f.errors).toEqual([]);
}, 20_000);

it("actual reload during an earlier async input hook consumes the late generated request", async () => {
	const entered = deferred(), release = deferred(); cleanup.push(async () => release.resolve());
	const f = await fixture({ inputDelay: { enter: entered.resolve, promise: release.promise } });
	const send = vi.spyOn(f.session, "sendUserMessage");
	await f.session.prompt(`/pr assist ${target.url}`); await entered.promise;
	await f.session.reload(); release.resolve();
	await send.mock.results[0].value;
	expect(f.requests).toEqual([]); expect(f.errors).toEqual([]);
}, 20_000);

it("actual tree navigation during async input handling consumes the late generated request", async () => {
	const entered = deferred(), release = deferred(); cleanup.push(async () => release.resolve());
	const f = await fixture({ inputDelay: { enter: entered.resolve, promise: release.promise } });
	await f.session.prompt("Seed session history.");
	const entry = f.session.sessionManager.getEntries().find(entry => entry.type === "message" && entry.message.role === "user")!;
	const send = vi.spyOn(f.session, "sendUserMessage");
	await f.session.prompt(`/pr assist ${target.url}`); await entered.promise;
	await f.session.navigateTree(entry.id, { summarize: false }); release.resolve();
	await send.mock.results[0].value;
	expect(f.requests).toEqual(["Seed session history."]); expect(f.errors).toEqual([]);
}, 20_000);

it.each(["rpc", "json", "print"] as const)("actual SDK rejects /pr assist in %s before GH/model activity", async mode => {
	const f = await fixture({ context: false }); await f.session.bindExtensions({ mode });
	await f.session.prompt(`/pr assist ${target.url}`);
	expect(f.errors.join(" ")).toContain("TUI-only"); expect(f.requests).toEqual([]); expect(await f.cli.readCalls()).toEqual([]);
}, 20_000);

it("actual reload during native auth preflight aborts the marked request in the new runtime", async () => {
	const entered = deferred(), release = deferred(); cleanup.push(async () => release.resolve());
	const f = await fixture();
	const configured = vi.spyOn(f.session.modelRuntime, "hasConfiguredAuth").mockReturnValue(false);
	const auth = vi.spyOn(f.session.modelRuntime, "checkAuth").mockImplementation(async () => {
		entered.resolve(); await release.promise; return { auth: { apiKey: "synthetic" }, source: "synthetic" } as any;
	});
	const send = vi.spyOn(f.session, "sendUserMessage");
	try {
		await f.session.prompt(`/pr assist ${target.url}`); await entered.promise;
		await f.session.reload(); release.resolve();
		await send.mock.results[0].value;
		expect(f.requests).toEqual([]); expect(f.errors).toEqual([]);
		expect(f.notices.join(" ")).toContain("request cancelled");
		expect(f.abortedStreams).toEqual([true]); // SDK enters an already-aborted stream; no provider work executes.
	} finally { configured.mockRestore(); auth.mockRestore(); }
}, 20_000);
