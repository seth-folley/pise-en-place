import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Compile } from "typebox/compile";
import { parseDocument } from "yaml";
import { skillEvalSchema, skillEvalReviewRubricSchema } from "../extensions/evals/skill-eval/config.ts";
import { defaults, loadConfig, parseConfig, saveConfig } from "../extensions/productivity/autocompact/config.ts";
import { loadSubagentConfig, thinkingLevels } from "../extensions/orchestration/subagent/config.ts";
import { loadContextFilterConfig } from "../src/shared/context-filter-config.ts";
import { readUsageConfig, writeUsageConfig } from "../src/shared/usage-attribution.ts";
import { isReadOnlyWorkspaceCommand, loadSafetyReadOnlyPaths } from "../extensions/safety/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const draft = "https://json-schema.org/draft/2020-12/schema";
const names = ["settings", "projects", "safety", "autocompact", "usage", "skill-eval", "skill-eval-review-rubric"] as const;
type Name = typeof names[number];
const schemas: Record<string, any> = {}, native: Record<string, any> = {};
const validators: Record<string, ReturnType<typeof Compile>> = {};
const cleanup: Array<() => Promise<void>> = [];
const json = async (file: string) => JSON.parse(await readFile(path.join(root, file), "utf8"));
const blocks = (source: string) => [...source.matchAll(/^[ \t]*```json[^\n]*\n([\s\S]*?)^[ \t]*```/gm)].map(match => JSON.parse(match[1]));
const schemaUrl = (name: Name) => `file:///absolute/path/to/pise-en-place/docs/schemas/${name}.schema.json`;

beforeAll(async () => {
	for (const name of ["settings", "models", "keybindings"]) native[name] = await json(`node_modules/@earendil-works/pi-coding-agent/schemas/${name}.schema.json`);
	const context = Object.fromEntries(Object.values(native).map(schema => [schema.$id, schema]));
	for (const name of names) {
		schemas[name] = await json(`docs/schemas/${name}.schema.json`);
		validators[name] = Compile(context, schemas[name]);
	}
});
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.unstubAllEnvs(); });
async function temporary() {
	const dir = await mkdtemp(path.join(os.tmpdir(), "pise-config-schemas-")); cleanup.push(() => rm(dir, { recursive: true, force: true }));
	const agent = path.join(dir, "agent"), cwd = path.join(dir, "project"); await mkdir(agent); await mkdir(path.join(cwd, ".pi"), { recursive: true });
	vi.stubEnv("HOME", dir); vi.stubEnv("PI_CODING_AGENT_DIR", agent);
	return { dir, agent, cwd };
}
async function put(file: string, value: unknown) { await writeFile(file, JSON.stringify(value)); }

it.each(names)("ships a local identifiable schema for %s through the existing docs inclusion", async name => {
	expect(schemas[name].$schema).toBe(draft); expect(schemas[name].$id).toBe(`urn:pise-en-place:schemas:${name}`);
	expect(validators[name].Check([])).toBe(false); expect(validators[name].Check("not config")).toBe(false);
	expect((await json("package.json")).files).toContain("docs");
});

it.each([["skill-eval", skillEvalSchema], ["skill-eval-review-rubric", skillEvalReviewRubricSchema]] as const)("exports %s exactly from its existing TypeBox source", (name, source) => {
	expect(schemas[name]).toEqual({ $schema: draft, $id: `urn:pise-en-place:schemas:${name}`, ...JSON.parse(JSON.stringify(source)) });
});

it.each([
	["skills/skill-eval-creator/assets/eval.yaml", "skill-eval"],
	["skills/skill-eval-reviewer/assets/review-rubric.yaml", "skill-eval-review-rubric"],
] as const)("keeps the %s annotation resolvable and its YAML valid without a new input field", async (file, name) => {
	const source = await readFile(path.join(root, file), "utf8"), reference = source.match(/^# yaml-language-server: \$schema=(.+)$/m)![1];
	expect(path.resolve(root, path.dirname(file), reference)).toBe(path.join(root, "docs/schemas", `${name}.schema.json`));
	const parsed = parseDocument(source, { uniqueKeys: true }); expect(parsed.errors).toEqual([]);
	const value = parsed.toJS(); expect(validators[name].Errors(value)).toEqual([]); expect(value.$schema).toBeUndefined();
	expect(validators[name].Check({ ...value, $schema: "not a supported YAML field" })).toBe(false);
});

it("validates all schema-bearing guide examples offline against the actual package and pinned Pi schemas", async () => {
	const examples = blocks(await readFile(path.join(root, "docs/configuration-validation.md"), "utf8"));
	let checked = 0;
	for (const example of examples) {
		if (!example.$schema) { expect(example["json.schemas"]).toBeInstanceOf(Array); continue; }
		const nativeSchema = Object.values(native).find(schema => schema.$id === example.$schema);
		const name = path.basename(example.$schema, ".schema.json");
		const validator = nativeSchema ? Compile(nativeSchema) : validators[name];
		expect(validator, example.$schema).toBeDefined(); expect(validator.Errors(example), example.$schema).toEqual([]); checked++;
	}
	expect(checked).toBe(4);
	for (const [name, example] of [["settings", { defaultThinkingLevel: "not-thinking" }], ["models", { providers: [] }], ["keybindings", { "app.session.tree": 12 }]] as const) {
		expect(Compile(native[name]).Check(example)).toBe(false);
	}
});

it("validates existing portable package documentation examples", async () => {
	const readme = blocks(await readFile(path.join(root, "README.md"), "utf8"));
	const safety = readme.find(value => value.readOnlyPaths); expect(validators.safety.Check(safety)).toBe(true);
	const subagents = readme.find(value => value.subagents); expect(validators.settings.Check(subagents)).toBe(true);
	const guidance = blocks(await readFile(path.join(root, "docs/private-guidance.md"), "utf8"))[0]; expect(validators.projects.Check(guidance)).toBe(true);
	const auto = blocks(await readFile(path.join(root, "docs/autocompact.md"), "utf8"))[0]; expect(validators.autocompact.Check(auto)).toBe(true);
	const usageSection = (await readFile(path.join(root, "docs/usage-tracking.md"), "utf8")).split("### Local attribution override")[1].split("## OpenAI Codex subscription limits")[0];
	expect(validators.usage.Check(blocks(usageSection)[0])).toBe(true);
});

it("composes native Pi validation with owned settings while keeping unrelated extension keys open", () => {
	const value = { $schema: schemaUrl("settings"), quietStartup: true, anotherExtension: { custom: true }, contextFileFilter: { enabled: true, projects: { "any-project-id": { scope: "paths", ignore: ["private/**"], skills: { scope: "names", ignore: ["private-skill"] } } } }, subagents: { defaults: { model: "provider/model-id", thinking: "high" }, agents: { futureRole: {} } } };
	expect(validators.settings.Errors(value)).toEqual([]);
	expect(validators.settings.Check({ ...value, quietStartup: 5 })).toBe(false);
	expect(schemas.settings.$defs.modelConfig.properties.thinking.enum).toEqual(thinkingLevels);
});

it.each([
	{ subagents: { defaults: { thinking: "turbo" } } }, { subagents: { defaults: { model: "   " } } }, { subagents: { defaults: { typo: true } } },
	{ subagents: { agents: { scout: [] } } }, { contextFileFilter: { enabled: "yes" } }, { contextFileFilter: { projects: [] } },
	{ contextFileFilter: { projects: { x: { scope: "all" } } } }, { contextFileFilter: { projects: { x: { skills: { scope: "paths" } } } } },
	{ contextFileFilter: { projects: { x: { ignore: [1] } } } }, { contextFileFilter: { projects: { x: { ignroe: [] } } } },
])("flags owned-field mistakes without altering runtime acceptance (%j)", value => { expect(validators.settings.Check(value)).toBe(false); });

it.each([
	["projects", { x: { additional_guidance: "  " } }], ["projects", { x: null }], ["projects", { x: { additional_guidence: "path" } }],
	["projects", { x: { additional_skills: "path" } }], ["projects", { x: { additional_skills: [1] } }], ["projects", { x: { additional_skills: ["  "] } }],
	["safety", { version: 2, readOnlyPaths: [] }], ["safety", { version: 1, readOnlyPaths: [1] }], ["safety", { version: 1, readOnlyPath: [] }],
	["autocompact", { enabled: "yes" }], ["autocompact", { ceilingTokens: 0 }], ["autocompact", { ceilingTokens: 1.5 }], ["autocompact", { ceilingTokens: Number.MAX_SAFE_INTEGER + 1 }],
	["usage", { tags: ["a"] }], ["usage", { version: 1, tags: [" "] }], ["usage", { version: 1, project: null }], ["usage", { version: 1, project: { gitBranch: 5 } }],
] as const)("flags malformed %s authoring (%j)", (name, value) => { expect(validators[name].Check(value)).toBe(false); });

it("accepts private project skill assignments without requiring guidance", () => {
	expect(validators.projects.Check({ x: { additional_skills: [] }, y: { additional_skills: ["~/private-skills/one", "relative/SKILL.md"] } })).toBe(true);
});

it("keeps optional defaults/empty maps valid and does not invent JSON defaults", () => {
	for (const [name, value] of [["settings", {}], ["projects", { $schema: schemaUrl("projects"), x: {} }], ["safety", { version: 1, readOnlyPaths: [] }], ["autocompact", {}], ["autocompact", { ceilingTokens: Number.MAX_SAFE_INTEGER }], ["usage", { version: 1, project: {}, tags: [] }]] as const) expect(validators[name].Check(value)).toBe(true);
	expect(schemas.autocompact.properties.enabled.default).toBe(defaults.enabled); expect(schemas.autocompact.properties.ceilingTokens.default).toBe(defaults.ceilingTokens);
	const empty = {}; validators.autocompact.Check(empty); expect(empty).toEqual({}); expect(parseConfig(empty)).toEqual(defaults);
});

it("leaves global/project settings merge, schema metadata, and lenient subagent behavior unchanged", async () => {
	const { agent, cwd } = await temporary();
	await put(path.join(agent, "settings.json"), { $schema: schemaUrl("settings"), subagents: { defaults: { model: "provider/base", thinking: "low" } }, contextFileFilter: { enabled: true, projects: { one: { ignore: ["a"] } } } });
	await put(path.join(cwd, ".pi/settings.json"), { $schema: schemaUrl("settings"), subagents: { agents: { scout: { thinking: "high" } } }, contextFileFilter: { projects: { two: { scope: "paths", ignore: ["b"] } } } });
	expect(loadSubagentConfig(cwd, "scout", { model: "provider/builtin", thinking: "off" }).config).toEqual({ model: "provider/base", thinking: "high" });
	expect(loadContextFilterConfig(cwd, agent)).toEqual({ enabled: true, projects: { one: { ignore: ["a"] }, two: { scope: "paths", ignore: ["b"] } } });
	await put(path.join(cwd, ".pi/settings.json"), { subagents: { defaults: { thinking: "invalid-runtime-value" } } });
	expect(loadSubagentConfig(cwd, "scout", { model: "provider/builtin", thinking: "off" }).config).toEqual({ model: "provider/base", thinking: "low" });
	await writeFile(path.join(cwd, ".pi/settings.json"), "{"); expect(loadContextFilterConfig(cwd, agent)?.projects).toHaveProperty("one");
});

it("keeps safety fail-closed and runtime home containment independent of schema validity", async () => {
	const { dir } = await temporary(), file = path.join(dir, "safety.json"), home = path.join(dir, "home");
	const config = { $schema: schemaUrl("safety"), version: 1, readOnlyPaths: ["$HOME/allowed", "$HOME/../outside", "/etc"] };
	expect(validators.safety.Check(config)).toBe(true); await put(file, config);
	expect(loadSafetyReadOnlyPaths(file, home)).toEqual([path.join(home, "allowed")]);
	expect(isReadOnlyWorkspaceCommand("rm -f $HOME/allowed/file", dir, [home])).toBe(false);
	await put(file, { ...config, version: 2 }); expect(loadSafetyReadOnlyPaths(file, home)).toEqual([]);
	await writeFile(file, "{"); expect(loadSafetyReadOnlyPaths(file, home)).toEqual([]);
});

it("keeps autocompact metadata harmless, invalid values rejected, and known-field rewrites unchanged", async () => {
	const { dir } = await temporary(), file = path.join(dir, "autocompact.json");
	await put(file, { $schema: schemaUrl("autocompact"), enabled: true, ignoredRuntimeKey: true });
	expect(await loadConfig(file)).toEqual({ ...defaults, enabled: true });
	await saveConfig({ ceilingTokens: 1000 }, file); expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ enabled: true, ceilingTokens: 1000 });
	await put(file, { ceilingTokens: 0 }); await expect(loadConfig(file)).rejects.toThrow("positive safe integer");
});

it("keeps usage schema metadata harmless, tags normalized, fallbacks/errors and writer behavior unchanged", async () => {
	const { cwd } = await temporary(), file = path.join(cwd, ".pi/usage.json");
	expect(await readUsageConfig(cwd)).toBeNull();
	await put(file, { $schema: schemaUrl("usage"), version: 1, project: { gitBranch: " branch " }, tags: [" one ", "one"] });
	const value = await readUsageConfig(cwd); expect(value).toEqual({ project: { gitRemote: undefined, gitBranch: "branch" }, tags: ["one"] });
	await writeUsageConfig(cwd, value!); expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ version: 1, project: { gitBranch: "branch" }, tags: ["one"] });
	await put(file, { version: 2 }); await expect(readUsageConfig(cwd)).rejects.toThrow("expected version 1");
	await put(file, { version: 1, tags: [" "] }); await expect(readUsageConfig(cwd)).rejects.toThrow("non-empty strings");
});
