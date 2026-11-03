import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TArray, TObject, TStringOptions } from "typebox";
import { createEventBus, parseFrontmatter, type ExtensionAPI, type ToolDefinition } from "@earendil-works/pi-coding-agent";
import { getSubagentDefinitions } from "../extensions/orchestration/subagent/agents.ts";
import subagent from "../extensions/orchestration/subagent/index.ts";

vi.mock("node:fs", async importOriginal => {
    const original = await importOriginal<typeof import("node:fs")>();
    return { ...original, readFileSync: vi.fn(original.readFileSync) };
});

afterEach(() => { vi.mocked(readFileSync).mockReset(); });

const subagentDirectory = new URL("../extensions/orchestration/subagent/", import.meta.url);

function registeredTool(): ToolDefinition {
    let tool!: ToolDefinition;
    subagent({
        events: createEventBus(), on() {}, registerCommand() {},
        registerTool(definition: ToolDefinition) { tool = definition; },
    } as unknown as ExtensionAPI);
    return tool;
}

describe("subagent child guidance", () => {
    it("prepends shared instructions exactly once to every role without mixing role bodies", () => {
        const shared = readFileSync(new URL("guidance.md", subagentDirectory), "utf8").trim();
        const definitions = getSubagentDefinitions();
        expect(definitions.map(({ name }) => name)).toEqual(["researcher", "reviewer", "scout"]);
        for (const definition of definitions) {
            const { body } = parseFrontmatter(readFileSync(new URL(`agents/${definition.name}.md`, subagentDirectory), "utf8"));
            expect(definition.systemPrompt).toBe(`${shared}\n\n${body.trim()}`);
            expect(definition.systemPrompt.split(shared)).toHaveLength(2);
        }
        expect(shared).toContain("Do not modify files or external state");
        expect(shared).toContain("respecting disabled-skill access restrictions");
        expect(shared).toContain("blocked or inconclusive");
        expect(shared).toContain("Static inspection is not runtime proof");
        expect(shared).toContain("task's requested response format");
    });

    it("does not load roles without nonempty shared instructions", () => {
        vi.mocked(readFileSync).mockReturnValueOnce("  \n");
        expect(getSubagentDefinitions()).toEqual([]);
        vi.mocked(readFileSync).mockImplementationOnce(() => { throw new Error("Missing guidance"); });
        expect(getSubagentDefinitions()).toEqual([]);
    });

    it("keeps the existing tool allowlists while sharpening role-specific evidence and output rules", () => {
        const definitions = Object.fromEntries(getSubagentDefinitions().map(definition => [definition.name, definition]));
        expect(Object.fromEntries(Object.entries(definitions).map(([name, definition]) => [name, definition.tools]))).toEqual({
            scout: ["read", "grep", "find", "ls"],
            researcher: ["read", "grep", "find", "ls"],
            reviewer: ["read", "grep", "find", "ls", "bash"],
        });
        expect(definitions.scout.systemPrompt).toContain("rather than expanding the assignment");
        expect(definitions.scout.systemPrompt).not.toContain("## Recommended Starting Points");
        expect(definitions.researcher.systemPrompt).toContain("## Answer");
        expect(definitions.researcher.systemPrompt).toContain("no live documentation lookup or network tool");
        expect(definitions.researcher.systemPrompt).toContain("guarantees from possibilities");
        expect(definitions.reviewer.systemPrompt).toContain("Bash is permitted only for read-only Git inspection");
        expect(definitions.reviewer.systemPrompt).toContain("triggering conditions, concrete consequence, and supporting evidence");
        expect(definitions.reviewer.systemPrompt).toContain("concrete consequences the approval may not have considered");
        expect(definitions.reviewer.systemPrompt).toContain("No findings does not establish correctness");
    });
});

describe("subagent caller guidance", () => {
    it("surfaces each package role's description and actual tools in the registered tool", () => {
        const tool = registeredTool();
        expect(tool.name).toBe("subagent");
        expect(tool.promptSnippet).toContain("read-only");
        for (const { name, description, tools } of getSubagentDefinitions()) {
            expect(tool.description).toContain(`${name}: ${description} (tools: ${tools.join(", ")}).`);
        }
        expect(tool.description).toContain("restricted by instructions to read-only Git inspection");
        expect(tool.description).toContain("No role may run builds, tests, network requests, or database commands");
    });

    it("gives callers routing, self-contained handoff, scope, and result-verification rules", () => {
        const guidelines = registeredTool().promptGuidelines!;
        expect(guidelines).toHaveLength(5);
        expect(guidelines.every(guideline => guideline.includes("subagent"))).toBe(true);
        const text = guidelines.join("\n");
        for (const rule of [
            "Check its tools and restrictions first",
            "report the capability gap",
            "scope/files or diff/base",
            "Children do not inherit your conversation",
            "Respect disabled-skill restrictions",
            "overlap only for intentional independent review",
            "Do trivial lookups directly",
            "not a prescribed conclusion",
            "Check material findings against the cited evidence",
            "successful tool execution is not proof the assignment was answered",
        ]) expect(text).toContain(rule);
    });

    it("keeps invocation fields unchanged and uses the same task guidance for both modes", () => {
        const parameters = registeredTool().parameters as TObject;
        expect(Object.keys(parameters.properties)).toEqual(["agent", "task", "tasks"]);
        const task = parameters.properties.task as TStringOptions;
        const parallelTask = (parameters.properties.tasks as TArray<TObject>).items.properties.task;
        expect(parameters.properties.task).toMatchObject({ type: "string" });
        expect(parallelTask).toMatchObject({ type: "string", description: task.description });
        expect(task.description).toContain("Self-contained assignment");
        expect(task.description).toContain("guidance paths");
    });
});
