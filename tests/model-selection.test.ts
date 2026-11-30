import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { formatSkillsForPrompt, loadSkillsFromDir } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";

const repository = fileURLToPath(new URL("../", import.meta.url));
const skillDirectory = resolve(repository, "skills/model-selection");
const skillPath = resolve(skillDirectory, "SKILL.md");
const maintenanceDirectory = resolve(repository, "skills/model-selection-maintenance");
const maintenancePath = resolve(maintenanceDirectory, "SKILL.md");
const referencePaths = ["openai.md", "benchmarklist.md", "review-record.md"]
	.map((name) => resolve(maintenanceDirectory, "references", name));
const skillText = readFileSync(skillPath, "utf8");

// Structural checks only: these cannot prove an agent's model choice or live API availability.
describe("model-selection skill packaging", () => {
	it.each([
		{ name: "model-selection", directory: skillDirectory, file: skillPath },
		{ name: "model-selection-maintenance", directory: maintenanceDirectory, file: maintenancePath },
	])("discovers $name once through the existing package registration without diagnostics", ({ name, directory, file }) => {
		const pkg = JSON.parse(readFileSync(resolve(repository, "package.json"), "utf8")) as {
			pi: { skills: string[] };
			files: string[];
		};
		expect(pkg.pi.skills).toContain("./skills");
		expect(pkg.files).toContain("skills");
		const results = pkg.pi.skills.map((dir) => loadSkillsFromDir({ dir: resolve(repository, dir), source: "path" }));
		const matches = results.flatMap((result) => result.skills).filter((skill) => skill.name === name);
		expect(matches).toHaveLength(1);
		expect(realpathSync(matches[0]!.filePath)).toBe(realpathSync(file));
		expect(matches[0]!.description.length).toBeGreaterThan(0);
		expect(matches[0]!.description.length).toBeLessThanOrEqual(1024);
		expect(results.flatMap((result) => result.diagnostics)
			.filter((diagnostic) => diagnostic.path?.startsWith(directory + sep))).toEqual([]);
	});

	it("discovers maintenance for explicit use but advertises only the decision skill", () => {
		const decision = loadSkillsFromDir({ dir: skillDirectory, source: "path" });
		const maintenance = loadSkillsFromDir({ dir: maintenanceDirectory, source: "path" });
		expect(decision.diagnostics).toEqual([]);
		expect(maintenance.diagnostics).toEqual([]);
		expect(decision.skills.map((skill) => skill.name)).toEqual(["model-selection"]);
		expect(maintenance.skills.map((skill) => skill.name)).toEqual(["model-selection-maintenance"]);
		expect(decision.skills[0]!.disableModelInvocation).toBe(false);
		expect(maintenance.skills[0]!.disableModelInvocation).toBe(true);
		const prompt = formatSkillsForPrompt([...decision.skills, ...maintenance.skills]);
		expect(prompt).toContain(skillPath);
		expect(prompt).not.toContain("model-selection-maintenance");
		expect(prompt).not.toContain("# Model selection");
		for (const reference of referencePaths) expect(prompt).not.toContain(reference);
	});

	it("keeps research material out of the self-contained decision skill", () => {
		expect(readdirSync(skillDirectory)).toEqual(["SKILL.md"]);
		expect(skillText).not.toContain("model-selection-maintenance");
		expect(skillText).not.toMatch(/\[[^\]]+\]\((?!#)[^)]+\)/);
		expect(skillText).not.toContain("benchmarklist.com");
	});

	it("provides one matrix row per task family and all six complexity/responsibility combinations", () => {
		const lines = skillText.split("\n");
		function table(headerPrefix: string): string[][] {
			const start = lines.findIndex((line) => line.startsWith(headerPrefix));
			expect(start).toBeGreaterThanOrEqual(0);
			const rows: string[][] = [];
			for (const line of lines.slice(start)) {
				if (!line.startsWith("|")) break;
				rows.push(line.split("|").slice(1, -1).map((cell) => cell.trim()));
			}
			return rows;
		}
		const families = table("| Task family | Primary deliverable |").slice(2).map((row) => row[0]);
		const matrix = table("| Task family | Bounded specialist |");
		expect(families).toHaveLength(10);
		expect(new Set(families).size).toBe(families.length);
		expect(matrix[0]).toEqual([
			"Task family", "Bounded specialist", "Bounded owner",
			"Investigative specialist", "Investigative owner", "Systemic specialist", "Systemic owner",
		]);
		expect(matrix.slice(2).map((row) => row[0])).toEqual(families);
		for (const row of matrix.slice(2)) {
			expect(row).toHaveLength(7);
			// Exact approved mappings; preserve all family/column coverage.
			expect(row.slice(1)).toEqual(row[0] === "Implementation"
				? ["GPT-6.2 Sol + medium", "GPT-6.2 Sol + medium", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + max", "GPT-6.2 Sol + max"]
				: row[0] === "Review"
					? ["GPT-6.2 Sol + medium", "GPT-6.2 Sol + medium", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + xhigh", "GPT-6.2 Sol + xhigh"]
					: row[0] === "Codebase discovery" || row[0] === "Research" || row[0] === "Diagnosis"
						|| row[0] === "Design and planning" || row[0] === "QA assessment" || row[0] === "Coordination and integration"
						? ["GPT-6.2 Sol + medium", "GPT-6.2 Sol + medium", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high"]
						: row[0] === "Visual verification" || row[0] === "Communication"
							? ["GPT-6.1 Terra + medium", "GPT-6.1 Terra + medium", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high", "GPT-6.2 Sol + high"]
							: Array(6).fill("Pending"));
		}
		expect(skillText).toContain("Review · Systemic · Specialist → GPT-6.2 Sol + xhigh");
		expect(skillText).toContain("Coordination and integration · Systemic · Outcome owner → GPT-6.2 Sol + high");
	});

	it("separates appearance-focused verification from integrated QA ownership", () => {
		// Instruction-presence checks, not proof of runtime classification or model quality.
		expect(skillText).not.toContain("QA and visual verification");
		expect(skillText).toContain("| QA assessment | Verified behavior or a complete QA assessment |");
		expect(skillText).toContain("| Visual verification | An appearance-focused assessment against references or visual requirements |");
		expect(skillText).toContain("Classify separately delegated contributions independently.");
		expect(skillText).toContain("A visual-only auditor can also be an Outcome owner.");
		expect(skillText).toContain("QA assessment · Investigative · Outcome owner → GPT-6.2 Sol + high");
		expect(skillText).toContain("Visual verification · Bounded · Outcome owner → GPT-6.1 Terra + medium");
	});

	it("includes task-specific value checks in maintenance proposals and records", () => {
		// Instruction-presence checks, not proof that a reviewing agent follows the policy.
		const maintenance = readFileSync(maintenancePath, "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		expect(maintenance).toContain("### Check task-specific value and marginal benefit");
		expect(maintenance).toContain("Neither cheapest-first nor strongest-first");
		expect(maintenance).toContain("**More expensive or slower pair:**");
		expect(maintenance).toContain("**Less expensive or faster pair:**");
		expect(maintenance).toContain("| Task-specific value |");
		expect(record).toContain("alternative considered");
		expect(record).toContain("why the marginal benefit is worthwhile or unresolved");
	});

	it("documents decision bases and follow-up without changing lookup semantics", () => {
		// Structural documentation checks; these do not evaluate recommendation quality.
		const maintenance = readFileSync(maintenancePath, "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		for (const basis of ["Supported recommendation", "Provisional judgment", "Insufficient evidence"]) {
			expect(maintenance).toContain(`| ${basis} |`);
			expect(record).toContain(`**${basis}:**`);
			expect(skillText).not.toContain(basis);
		}
		expect(maintenance).toContain("All mapping changes still require explicit human approval");
		expect(maintenance).toContain("publish only the concrete pair in the decision matrix");
		for (const content of [maintenance, record]) {
			expect(content).toContain("candidate pairs, representative assignments, and acceptance criteria");
		}
	});

	it("starts maintenance with assignment needs and complementary source checks", () => {
		// Instruction-presence checks, not evidence of candidate fairness or source correctness.
		const maintenance = readFileSync(maintenancePath, "utf8");
		const openai = readFileSync(resolve(maintenanceDirectory, "references/openai.md"), "utf8");
		const benchmarks = readFileSync(resolve(maintenanceDirectory, "references/benchmarklist.md"), "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		expect(maintenance).toContain("### Start with the assignment, not the leaderboard");
		expect(maintenance).toContain("before searching scores");
		expect(maintenance).toContain("compared, excluded, infeasible, or left unmeasured");
		expect(record).toContain("Missing rows are not model failures");
		expect(openai).toContain("https://learn.chatgpt.com/docs/model-selection");
		expect(openai).toContain("without executing remote code");
		expect(benchmarks).toContain("https://livebench.ai/");
		expect(benchmarks).toContain("Resolve the actual release from published metadata");
		expect(benchmarks).toContain("an entire suite's reported cost is not per-task cost");
		expect(benchmarks).toContain("same evidence, not independent corroboration");
	});

	it("retains decision-critical editorial text separately from measured configurations", () => {
		const maintenance = readFileSync(maintenancePath, "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		expect(maintenance).toContain("a retrieval date or hash alone cannot reconstruct changed content");
		expect(record).toContain("selected task/priority, exact recommended pair");
		expect(record).toContain("a short supporting excerpt");
		expect(record).toContain("tested identities/efforts from current-model substitutions");
		expect(record).toContain("Creating a separate source archive requires authorization");
	});

	it("prioritizes unresolved follow-up without creating execution or routing authority", () => {
		const maintenance = readFileSync(maintenancePath, "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		for (const content of [maintenance, record]) {
			expect(content).toContain("still open, addressed, superseded, or outside this review's scope");
			expect(content).toContain("proposed checkpoint is not an agreed schedule");
		}
		expect(maintenance).toContain("do not silently skip an intermediate effort");
		expect(record).toContain("Human-directed review trigger/checkpoint");
		expect(record).toContain("Accepted owner or unassigned");
		expect(record).toContain("not assigning work, approval to evaluate, or permission to change routing");
	});

	it("requires proportionate comparison plans and discloses adjudication and sampling limits", () => {
		const maintenance = readFileSync(maintenancePath, "utf8");
		const record = readFileSync(resolve(maintenanceDirectory, "references/review-record.md"), "utf8");
		expect(maintenance).toContain("Preparation, artifact creation, and execution require their own authorization");
		expect(maintenance).toContain("acceptance criteria before execution");
		expect(maintenance).toContain("independent or model-label-blinded adjudication");
		expect(maintenance).toContain("Plan repeat runs when variability could change the decision");
		expect(maintenance).toContain("Retain failures, recoveries, timeouts, and exclusions");
		expect(record).toContain("Effective model/effort and actual evidence delivery");
		expect(record).toContain("Evaluated agents must not receive answer keys");
		expect(record).toContain("SDK estimates versus billing/subscription distinctions");
		expect(record).toContain("A suggested comparison is not an executed result");
	});

	it("resolves portable local Markdown links and uses HTTPS for external sources", () => {
		for (const file of [maintenancePath, ...referencePaths]) {
			const content = readFileSync(file, "utf8");
			const links = [...content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1]!);
			expect(links.length).toBeGreaterThan(0);
			let localLinks = 0;
			for (const link of links) {
				if (/^[a-z]+:/i.test(link)) {
					expect(new URL(link).protocol).toBe("https:");
					continue;
				}
				localLinks++;
				expect(link).not.toMatch(/^(?:\/|~)/);
				const target = resolve(dirname(file), link);
				expect(relative(resolve(repository, "skills"), target).split(sep)).not.toContain("..");
				expect(readFileSync(target, "utf8").length).toBeGreaterThan(0);
			}
			expect(localLinks).toBeGreaterThan(0);
		}
	});
});
