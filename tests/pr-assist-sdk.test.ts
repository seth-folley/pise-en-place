import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAssistantMessageEventStream, type AssistantMessage } from "@earendil-works/pi-ai";
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it, vi } from "vitest";
import currentPr from "../extensions/productivity/current-pr.ts";
import context from "../extensions/productivity/context.ts";
import { createPrAssistHandler } from "../extensions/productivity/pr-assist/command.ts";
import { prepared, target, createAssistCliFixture } from "./fixtures/pr-assist.ts";
import type { preparePrAssist } from "../extensions/productivity/pr-assist/prepare.ts";
import { skillBlockingSessionChangedEvent } from "../src/shared/skill-blocking-session.ts";

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
function deferred() { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; }
async function fixture(options: { disabled?: boolean; missing?: boolean; unreadable?: boolean; noAuth?: boolean; prepare?: typeof preparePrAssist; context?: boolean; inputDelay?: { enter: () => void; promise: Promise<void> } } = {}) {
	const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "pr-assist-sdk-")));
	cleanup.push(() => rm(root, { recursive: true, force: true }));
	const agentDir = path.join(root, "agent"), cwd = path.join(root, "project"); await mkdir(agentDir); await mkdir(cwd);
	vi.stubEnv("HOME", root); vi.stubEnv("PI_CODING_AGENT_DIR", agentDir); vi.stubEnv("PI_OFFLINE", "1");
	for (const key of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_OAUTH_TOKEN", "ANTHROPIC_FEDERATION_RULE_ID", "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_IDENTITY_TOKEN_FILE"]) vi.stubEnv(key, "");
	const cli = await createAssistCliFixture(root, { git: options.disabled ? {
		"rev-parse --show-toplevel": { stdout: cwd }, "config --get remote.origin.url": { stdout: "git@github.com:example/app.git" },
	} : {} });
	for (const [key, value] of Object.entries(cli.env)) vi.stubEnv(key, value);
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
		const handler = createPrAssistHandler(pi, { prepare: options.prepare });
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
		extensionFactories: [...(options.inputDelay ? [delayInput] : []), ...(options.context === false ? [] : [context]), options.prepare ? injected : currentPr, ...(options.disabled ? [bypass] : [])],
		agentsFilesOverride: () => ({ agentsFiles: [] }), systemPromptOverride: () => "Offline synthetic PR assistance fixture." });
	await loader.reload();
	const { session } = await createAgentSession({ cwd, agentDir, model, modelRuntime: runtime, resourceLoader: loader,
		settingsManager: settings, sessionManager: SessionManager.inMemory(cwd), tools: [] });
	cleanup.push(async () => { await session.abort(); session.dispose(); });
	session.agent.streamFunction = (_model, transcript, options) => {
		if (options?.signal?.aborted) {
			abortedStreams.push(true);
			const error: AssistantMessage = { role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(), stopReason: "aborted", content: [],
				usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } };
			const stream = createAssistantMessageEventStream(); stream.push({ type: "error", reason: "aborted", error }); stream.end(); return stream;
		}
		const user = transcript.messages.filter(message => message.role === "user").at(-1)!;
		requests.push(typeof user.content === "string" ? user.content : user.content.map(part => part.type === "text" ? part.text : "").join("\n"));
		const message: AssistantMessage = { role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(),
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
			stopReason: "stop", content: [{ type: "text", text: "Synthetic orientation, not semantic QA." }] };
		const stream = createAssistantMessageEventStream(); stream.push({ type: "start", partial: message }); stream.push({ type: "done", reason: "stop", message }); stream.end(); return stream;
	};
	session.subscribe(event => { if (event.type === "agent_settled") settled.resolve(); });
	await session.bindExtensions({ mode: "tui", uiContext: { notify: (text: string) => notices.push(text) } as any,
		onError: error => { errors.push(error.error); failed.resolve(); } });
	if (options.unreadable) await rm(path.join(skillPath, "SKILL.md"));
	return { session, cli, errors, notices, requests, abortedStreams, settled, failed, cwd };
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
