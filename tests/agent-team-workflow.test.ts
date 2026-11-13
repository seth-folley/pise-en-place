import { readFileSync, realpathSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { formatSkillsForPrompt, loadSkillsFromDir } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";

const repository = fileURLToPath(new URL("../", import.meta.url));
const skillDirectory = resolve(repository, "skills/agent-team-workflow");
const skillPath = resolve(skillDirectory, "SKILL.md");
const referencePath = resolve(skillDirectory, "references/planning-and-handoffs.md");
const pkg = JSON.parse(readFileSync(resolve(repository, "package.json"), "utf8")) as {
	pi: { skills: string[] };
	files: string[];
};

describe("agent team foundation (discovery and source checks, not behavioral proof)", () => {
	it("is discovered once through the existing package skill registration without diagnostics", () => {
		expect(pkg.pi.skills).toContain("./skills");
		expect(pkg.files).toContain("skills");
		const results = pkg.pi.skills.map((dir) => loadSkillsFromDir({ dir: resolve(repository, dir), source: "path" }));
		const matches = results.flatMap((result) => result.skills)
			.filter((skill) => skill.name === "agent-team-workflow");
		expect(matches).toHaveLength(1);
		expect(realpathSync(matches[0]!.filePath)).toBe(realpathSync(skillPath));
		expect(matches[0]!.description.length).toBeGreaterThan(0);
		expect(matches[0]!.description.length).toBeLessThanOrEqual(1024);
		const diagnostics = results.flatMap((result) => result.diagnostics)
			.filter((diagnostic) => diagnostic.path?.startsWith(skillDirectory + sep));
		expect(diagnostics).toEqual([]);
	});

	it("advertises only the foundation, not its supporting reference as another skill", () => {
		const result = loadSkillsFromDir({ dir: skillDirectory, source: "path" });
		expect(result.diagnostics).toEqual([]);
		expect(result.skills.map((skill) => skill.name)).toEqual(["agent-team-workflow"]);
		expect(result.skills[0]!.disableModelInvocation).toBe(false);
		const prompt = formatSkillsForPrompt(result.skills);
		expect(prompt).toContain("agent-team-workflow");
		expect(prompt).toContain(skillPath);
		expect(prompt).not.toContain("planning-and-handoffs.md");
	});

	it("keeps supporting Markdown links resolvable within the portable skill directory", () => {
		for (const file of [skillPath, referencePath]) {
			const content = readFileSync(file, "utf8");
			const links = [...content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1]!);
			expect(links.length).toBeGreaterThan(0);
			for (const link of links) {
				expect(link).not.toMatch(/^(?:[a-z]+:|\/|~)/i);
				const target = resolve(dirname(file), link);
				expect(relative(skillDirectory, target).split(sep)).not.toContain("..");
				expect(readFileSync(target, "utf8").length).toBeGreaterThan(0);
			}
		}
	});
});
