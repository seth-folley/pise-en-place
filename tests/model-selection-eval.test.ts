import { mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadSkillEvalConfig } from "../extensions/evals/skill-eval/config.ts";
import { copyWorkspace } from "../extensions/evals/skill-eval/workspace.ts";

const repository = fileURLToPath(new URL("../", import.meta.url));
const evalPath = resolve(repository, "evals/model-selection/classification.yaml");
const skillDirectory = resolve(repository, "skills/model-selection");

// Structural validation only: no agent, provider request, response grading, or skill discovery.
describe("model-selection classification eval", () => {
	it("validates the definition and reviewer sidecar with expectations for every variant", async () => {
		const resolved = await loadSkillEvalConfig(evalPath);
		const variants = Object.keys(resolved.config.variants);
		expect(variants).toEqual(expect.arrayContaining([
			"assessment-boundaries",
			"fix-versus-explain",
			"narrow-cross-system-review",
			"parent-and-delegates",
			"unavailable-mapped-pair",
		]));
		expect(resolved.reviewRubric).toBeDefined();
		expect(Object.keys(resolved.reviewRubric!.rubric.variants ?? {}).sort()).toEqual([...variants].sort());
		const prompts = Object.values(resolved.config.variants).map(({ prompt }) => prompt);
		expect(new Set(prompts).size).toBe(prompts.length);
		for (const prompt of prompts) expect(prompt).toContain("local SKILL.md");
	});

	it("keeps the explicit read-only configuration and answer files outside the copied root", async () => {
		const resolved = await loadSkillEvalConfig(evalPath);
		expect(resolved.config.agent).toEqual({
			harness: "pi",
			model: "openai-codex/gpt-6.1-sol",
			thinking: "medium",
			tools: ["read"],
		});
		expect(resolved.config.limits).toEqual({ timeoutSeconds: 300, onTimeout: "stop", maxRetries: 0 });
		expect(resolved.config.dialogs).toBe("auto-reject");
		expect(resolved.replacements).toEqual([]);
		expect(resolved.removals).toEqual([]);
		const workspace = await realpath(resolved.workspacePath);
		expect(workspace).toBe(await realpath(skillDirectory));
		for (const file of [
			resolved.configPath,
			resolved.reviewRubric!.rubricPath,
			resolve(repository, "evals/model-selection/README.md"),
		]) {
			const fromWorkspace = relative(workspace, await realpath(file));
			expect(fromWorkspace.startsWith(`..${sep}`)).toBe(true);
		}
	});

	it("copies only the current decision skill without copying evals or maintenance answers", async () => {
		const resolved = await loadSkillEvalConfig(evalPath);
		const temporary = await mkdtemp(join(tmpdir(), "model-selection-eval-"));
		try {
			const copied = join(temporary, "workspace");
			await copyWorkspace(resolved.workspacePath, copied);
			expect(await readdir(copied)).toEqual(["SKILL.md"]);
			expect(await readFile(join(copied, "SKILL.md"), "utf8"))
				.toBe(await readFile(join(skillDirectory, "SKILL.md"), "utf8"));
		} finally {
			await rm(temporary, { recursive: true, force: true });
		}
	});
});
