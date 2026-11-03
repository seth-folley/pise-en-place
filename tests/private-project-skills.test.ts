import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { createAssistantMessageEventStream, type AssistantMessage } from "@earendil-works/pi-ai";
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager, type ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import contextExtension from "../extensions/productivity/context.ts";
import { loadAdditionalSkills, loadPrivateProjectConfig, resolveAdditionalSkills } from "../src/shared/private-project-config.ts";
import { getDisabledSkillDirectories, disabledSkillForPath } from "../src/shared/disabled-skill-access.ts";

const cleanup: (() => unknown | Promise<unknown>)[] = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.unstubAllEnvs(); });

function fixture() {
	const root = mkdtempSync("/tmp/pi-private-skills-");
	cleanup.push(() => rmSync(root, { recursive: true, force: true }));
	const agentDir = join(root, "agent"); mkdirSync(agentDir);
	vi.stubEnv("HOME", root); vi.stubEnv("PI_CODING_AGENT_DIR", agentDir); vi.stubEnv("PI_OFFLINE", "1");
	vi.stubEnv("GIT_CONFIG_GLOBAL", join(root, "no-git-config")); vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
	for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_TEMPLATE_DIR", "GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"]) vi.stubEnv(key, undefined);
	const project = (name: string, remote = name) => {
		const cwd = join(root, name); mkdirSync(cwd);
		execFileSync("git", ["init", "-q", cwd]);
		execFileSync("git", ["remote", "add", "origin", `https://github.com/example/${remote}.git`], { cwd });
		return cwd;
	};
	const skill = (directory: string, name = directory, extra = "") => {
		const baseDir = join(root, "private-skills", directory); mkdirSync(baseDir, { recursive: true });
		const file = join(baseDir, "SKILL.md");
		writeFileSync(file, `---\nname: ${name}\ndescription: Description for ${directory}\n${extra}---\nPRIVATE_BODY_${directory}\n`);
		return file;
	};
	const configure = (value: unknown) => writeFileSync(join(agentDir, "projects.json"), JSON.stringify(value));
	return { root, agentDir, project, skill, configure };
}

it("resolves only the selected project's paths from the agent directory, expanding home and deduplicating", () => {
	const f = fixture();
	f.configure({ "github.com:example/app": { additional_skills: [" ~/private-skills/one ", "../private-skills/one", "relative/SKILL.md"] },
		"github.com:example/other": { additional_skills: "malformed but unrelated" } });
	expect(resolveAdditionalSkills("github.com:example/app")).toEqual({ paths: [join(f.root, "private-skills/one"), join(f.agentDir, "relative/SKILL.md")], errors: [] });
	expect(resolveAdditionalSkills("github.com:example/missing")).toEqual({ paths: [], errors: [] });
	expect(resolveAdditionalSkills(undefined)).toEqual({ paths: [], errors: [] });
});

it("keeps field failures independent, reports malformed config, and preserves valid skill entries", () => {
	const f = fixture(), file = f.skill("one");
	f.configure({ app: { additional_guidance: 12, additional_skills: [file, " ", false] } });
	const state = resolveAdditionalSkills("app");
	expect(state.paths).toEqual([file]); expect(state.errors).toHaveLength(2);
	expect(loadAdditionalSkills(state).skills.map(skill => skill.name)).toEqual(["one"]);
	f.configure({ app: { additional_guidance: "guide.md", additional_skills: false } });
	expect(resolveAdditionalSkills("app").errors[0]).toContain("must be an array");
	expect(loadPrivateProjectConfig("app").config?.additional_guidance).toBe("guide.md");
	for (const value of [[], null, { app: null }, { app: [] }]) {
		f.configure(value); expect(resolveAdditionalSkills("app").errors).toHaveLength(1);
	}
	writeFileSync(join(f.agentDir, "projects.json"), "{");
	expect(resolveAdditionalSkills("app").errors[0]).toContain("failed to read projects.json");
});

it("uses native directory discovery and reports missing paths and invalid skills", () => {
	const f = fixture(), one = f.skill("one"), two = f.skill("nested/two", "two");
	writeFileSync(two, "---\nname: two\n---\nMissing description\n");
	f.configure({ app: { additional_skills: [join(f.root, "private-skills"), join(f.root, "missing")] } });
	const loaded = loadAdditionalSkills(resolveAdditionalSkills("app"));
	expect(loaded.skills.map(skill => skill.filePath)).toEqual([one]);
	expect(loaded.errors.join("\n")).toContain("description is required");
	expect(loaded.errors.join("\n")).toContain("skill path does not exist");
});

async function sdk(f: ReturnType<typeof fixture>, cwd: string, normalSkills: string[] = []) {
	const runtime = await ModelRuntime.create({ authPath: join(f.root, "auth.json"), modelsPath: join(f.root, "models.json"), modelsStorePath: join(f.root, "model-store.json"), allowModelNetwork: false });
	await runtime.setRuntimeApiKey("anthropic", "fake-in-memory-test-key");
	const model = runtime.getModel("anthropic", "claude-sonnet-4-5")!;
	const settings = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
	const loader = new DefaultResourceLoader({ cwd, agentDir: f.agentDir, settingsManager: settings, noExtensions: true, noSkills: true,
		additionalSkillPaths: normalSkills, noPromptTemplates: true, noThemes: true, noContextFiles: true, extensionFactories: [contextExtension] });
	await loader.reload();
	const { session } = await createAgentSession({ cwd, agentDir: f.agentDir, model, modelRuntime: runtime, resourceLoader: loader,
		sessionManager: SessionManager.inMemory(cwd), settingsManager: settings, tools: ["read"] });
	cleanup.push(async () => { await session.abort(); session.dispose(); });
	const notices: string[] = [], errors: string[] = [], requests: { system: string; text: string }[] = [];
	await session.bindExtensions({ mode: "tui", uiContext: { notify: (text: string) => { notices.push(text); } } as unknown as ExtensionUIContext, onError: error => errors.push(error.error) });
	session.agent.streamFunction = (_model, context) => {
		requests.push({ system: context.messages.filter(message => message.role === "system").map(message => [message.content, ...Object.values(message.sections ?? {})].join("\n")).join("\n"), text: JSON.stringify(context.messages.at(-1)?.content) });
		const message: AssistantMessage = { role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(), stopReason: "stop", content: [{ type: "text", text: "Done" }],
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } };
		const stream = createAssistantMessageEventStream(); stream.push({ type: "start", partial: message }); stream.push({ type: "done", reason: "stop", message }); stream.end(); return stream;
	};
	return { session, loader, requests, notices, errors };
}

it("native SDK loads assignments only for matching projects, including another checkout with the same remote", async () => {
	const f = fixture(), app = f.project("app"), other = f.project("other"), checkout = f.project("checkout", "app"), file = f.skill("one");
	f.configure({ "github.com:example/app": { additional_skills: [file] } });
	for (const [cwd, names] of [[app, ["one"]], [other, []], [checkout, ["one"]]] as const) {
		const s = await sdk(f, cwd);
		expect(s.loader.getSkills().skills.map(skill => skill.name)).toEqual(names);
		await s.session.prompt("Describe your available workflows");
		expect(s.requests[0].system.includes("Description for one")).toBe(names.length > 0);
		expect(s.requests[0].system).not.toContain("PRIVATE_BODY_one");
		expect(s.errors).toEqual([]);
	}
}, 20_000);

it("supports native explicit commands, manual-only skills, deduplication, collisions, and assignment removal on reload", async () => {
	const f = fixture(), app = f.project("app"), one = f.skill("one"), manual = f.skill("manual", "manual", "disable-model-invocation: true\n"), collision = f.skill("collision", "one");
	f.configure({ "github.com:example/app": { additional_skills: [one, manual, collision] } });
	const s = await sdk(f, app, [one]);
	expect(s.loader.getSkills().skills.map(skill => skill.name)).toEqual(["one", "manual"]);
	expect(s.loader.getSkills().diagnostics.some(diagnostic => diagnostic.type === "collision")).toBe(true);
	await s.session.prompt("Describe workflows");
	expect(s.requests[0].system).not.toContain("Description for manual");
	expect(s.requests[0].system.split("Description for one")).toHaveLength(2);
	await s.session.prompt("/skill:manual do the work");
	expect(s.requests.at(-1)?.text).toContain("PRIVATE_BODY_manual");
	f.configure({ "github.com:example/app": { additional_skills: [] } });
	await s.session.reload();
	expect(s.loader.getSkills().skills.map(skill => skill.name)).toEqual(["one"]);
	expect(s.errors).toEqual([]);
}, 20_000);

it("reports bad paths through /context without losing guidance or valid skills, and reload recovers", async () => {
	const f = fixture(), app = f.project("app"), file = f.skill("one"), guidance = join(f.root, "guide.md"), missing = join(f.root, "missing");
	writeFileSync(guidance, "PRIVATE_GUIDANCE_SENTINEL");
	f.configure({ "github.com:example/app": { additional_guidance: guidance, additional_skills: [file, missing, null] } });
	const s = await sdk(f, app);
	await s.session.prompt("/context");
	expect(s.notices.at(-1)).toContain(missing); expect(s.notices.at(-1)).toContain("Error:");
	await s.session.prompt("Work");
	expect(s.requests[0].system).toContain("PRIVATE_GUIDANCE_SENTINEL"); expect(s.requests[0].system).toContain("Description for one");
	f.configure({ "github.com:example/app": { additional_skills: [file] } });
	await s.session.reload(); await s.session.prompt("/context");
	expect(s.notices.at(-1)).not.toContain("Error:"); expect(s.errors).toEqual([]);
}, 20_000);

it("existing ignores hide assigned skills and block commands and file reads", async () => {
	const f = fixture(), app = f.project("app"), file = f.skill("one");
	f.configure({ "github.com:example/app": { additional_skills: [file] } });
	writeFileSync(join(f.agentDir, "settings.json"), JSON.stringify({ contextFileFilter: { projects: { "github.com:example/app": { skills: { ignore: ["one"] } } } } }));
	const s = await sdk(f, app);
	await s.session.prompt("Work"); expect(s.requests[0].system).not.toContain("Description for one");
	await s.session.prompt("/skill:one"); expect(s.requests).toHaveLength(1);
	expect(s.notices.at(-1)).toContain("Blocked disabled project skill");
	const directories = getDisabledSkillDirectories(app);
	expect(disabledSkillForPath(file, app, directories)?.name).toBe("one");
	const result = await s.session.extensionRunner!.emitToolCall({ type: "tool_call", toolName: "read", toolCallId: "blocked", input: { path: file } });
	expect(result).toMatchObject({ block: true });
	// Assignment edits must not unblock a skill that remains loaded until reload.
	f.configure({ "github.com:example/app": { additional_skills: [] } });
	const stillBlocked = await s.session.extensionRunner!.emitToolCall({ type: "tool_call", toolName: "read", toolCallId: "still-blocked", input: { path: file } });
	expect(stillBlocked).toMatchObject({ block: true });
	await s.session.reload();
	const removed = await s.session.extensionRunner!.emitToolCall({ type: "tool_call", toolName: "read", toolCallId: "removed", input: { path: file } });
	expect(removed?.block).not.toBe(true); expect(s.errors).toEqual([]);
}, 20_000);

it("blocking an assigned standalone Markdown skill does not block enabled siblings", async () => {
	const f = fixture(), app = f.project("app"), directory = join(f.root, "standalone"); mkdirSync(directory);
	const one = join(directory, "one.md"), two = join(directory, "two.md");
	writeFileSync(one, "---\nname: one\ndescription: First\n---\nOne\n");
	writeFileSync(two, "---\nname: two\ndescription: Second\n---\nTwo\n");
	f.configure({ "github.com:example/app": { additional_skills: [one, two] } });
	writeFileSync(join(f.agentDir, "settings.json"), JSON.stringify({ contextFileFilter: { projects: { "github.com:example/app": { skills: { ignore: ["one"] } } } } }));
	const s = await sdk(f, app);
	const call = (file: string) => s.session.extensionRunner!.emitToolCall({ type: "tool_call", toolName: "read", toolCallId: "standalone", input: { path: file } });
	expect(await call(one)).toMatchObject({ block: true });
	expect((await call(two))?.block).not.toBe(true);
	expect((await call(join(directory, "notes.md")))?.block).not.toBe(true);
}, 20_000);
