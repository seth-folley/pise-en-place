import { describe, expect, it } from "vitest";
import { getSubagentDefinitions } from "../extensions/orchestration/subagent/agents.ts";
import { resolveSubagentConfig, type ResolvedSubagentConfig, type SubagentsConfig } from "../extensions/orchestration/subagent/config.ts";

const builtIn: ResolvedSubagentConfig = { model: "anthropic/claude-haiku-4-5", thinking: "low" };

describe("subagent configuration", () => {
    it("loads the current package model and thinking defaults for each role", () => {
        expect(Object.fromEntries(getSubagentDefinitions().map(({ name, defaults }) => [name, defaults]))).toEqual({
            scout: { model: "gpt-6-luna", thinking: "low" },
            researcher: { model: "gpt-6.2-sol", thinking: "medium" },
            reviewer: { model: "gpt-6.2-sol", thinking: "high" },
        });
    });

    it("applies global and project defaults before role-specific overrides", () => {
        const globalConfig: SubagentsConfig = {
            defaults: { model: "anthropic/claude-sonnet-4-5", thinking: "medium" },
            agents: { scout: { thinking: "high" } },
        };
        const projectConfig: SubagentsConfig = {
            defaults: { thinking: "low" },
            agents: { scout: { model: "openai/gpt-5" } },
        };

        expect(resolveSubagentConfig("scout", builtIn, globalConfig, projectConfig)).toEqual({
            config: { model: "openai/gpt-5", thinking: "low" },
            modelOverridden: true,
        });
    });

    it("retains package role defaults when no settings are configured", () => {
        expect(resolveSubagentConfig("scout", builtIn)).toEqual({ config: builtIn, modelOverridden: false });
    });

    it("does not treat a thinking-only override as a model override", () => {
        expect(resolveSubagentConfig("scout", builtIn, { defaults: { thinking: "medium" } })).toEqual({
            config: { ...builtIn, thinking: "medium" },
            modelOverridden: false,
        });
    });
});
