import { describe, expect, it, vi } from "vitest";
import { Value } from "typebox/value";
import type { ExtensionAPI, ExtensionToolContext, ToolDefinition } from "@earendil-works/pi-coding-agent";
import todos from "../extensions/productivity/todos.ts";

function setup() {
	let tool: ToolDefinition<any, any>;
	const events = new Map<string, (...args: any[]) => any>();
	const appendEntry = vi.fn();
	todos({ on: (name: string, handler: (...args: any[]) => any) => { events.set(name, handler); }, registerTool: (value: ToolDefinition<any, any>) => { tool = value; }, registerCommand() {}, appendEntry } as unknown as ExtensionAPI);
	const ctx = { hasUI: false, sessionManager: { getBranch: () => [] } } as unknown as ExtensionToolContext;
	return { tool: tool!, events, appendEntry, ctx,
		async run(action: string, extra: Record<string, unknown> = {}) {
			const result = await tool.execute("direct", { action, ...extra }, undefined, undefined, ctx);
			expect(result.structuredContent).toBe(result.details);
			expect(Value.Check(tool.outputSchema!, result.structuredContent)).toBe(true);
			return result;
		},
	};
}

describe("todo structured-output pilot", () => {
	it("returns the existing v1 snapshot while preserving readable messages and detached state", async () => {
		const s = setup(); const added = await s.run("add", { text: "one" });
		expect(added.content).toEqual([{ type: "text", text: "Added todo #1: one" }]);
		expect(added.structuredContent).toMatchObject({ version: 1, action: "add", nextId: 2, todos: [{ id: 1, text: "one", done: false }] });
		await s.run("done", { id: 1 }); expect(added.details.todos[0].done).toBe(false);
		await s.run("undone", { id: 1 }); await s.run("toggle", { id: 1 });
		expect((await s.run("edit", { id: 1, text: "new" })).details.todos[0]).toMatchObject({ text: "new", done: true });
		expect((await s.run("remove", { id: 1 })).details.todos).toEqual([]);
		await s.run("add", { text: "two" }); expect((await s.run("clear")).details.nextId).toBe(1);
	});
	it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])("rejects non-positive/fractional IDs in the declared input schema (%s)", id => {
		const s = setup(); expect(Value.Check(s.tool.parameters, { action: "done", id })).toBe(false);
		expect(Value.Check(s.tool.parameters, { action: "done", id: 1 })).toBe(true);
	});
	it.each([0, -1, 1.5, "1", null, Number.MAX_SAFE_INTEGER + 1])("rejects invalid raw IDs before SDK coercion (%j)", id => {
		const s = setup(); expect(() => s.tool.prepareArguments!({ action: "done", id })).toThrow("positive safe integer");
	});
	it("preserves business-error fields/messages without a new thrown/error-result contract", async () => {
		const s = setup();
		for (const [action, args, error] of [["add", {}, "text required"], ["done", {}, "id required"], ["remove", { id: 123 }, "#123 not found"]] as const) {
			const result = await s.run(action, args); expect(result.details.error).toBe(error); expect(result.isError).toBeUndefined();
		}
	});
	it("appends existing todo-state entries only for successful nested mutations", async () => {
		const s = setup(); const result = await s.run("add", { text: "nested" });
		const event = { toolName: "todo", parentToolCallId: "script", isError: false, details: result.details };
		await s.events.get("tool_result")!({ ...event, parentToolCallId: undefined });
		await s.events.get("tool_result")!({ ...event, isError: true });
		await s.events.get("tool_result")!({ ...event, details: { ...result.details, error: "failed" } });
		await s.events.get("tool_result")!({ ...event, details: { ...result.details, action: "list" } });
		expect(s.appendEntry).not.toHaveBeenCalled();
		await s.events.get("tool_result")!(event); expect(s.appendEntry).toHaveBeenCalledExactlyOnceWith("todo-state", result.details);
	});
	it("advances revisions only for successful mutations, independently of ID reset", async () => {
		const s = setup(); expect((await s.run("list")).details.revision).toBe(0);
		expect((await s.run("add", { text: "one" })).details.revision).toBe(1);
		expect((await s.run("done", { id: 1 })).details.revision).toBe(2);
		expect((await s.run("remove", { id: 123 })).details.revision).toBe(2);
		expect((await s.run("clear")).details).toMatchObject({ revision: 3, nextId: 1 });
	});
	it("ignores stale result snapshots after a newer custom snapshot, including clear", async () => {
		const s = setup(); const old = (await s.run("add", { text: "stale" })).details;
		const cleared = (await s.run("clear")).details;
		const branch: any[] = [{ type: "custom", customType: "todo-state", data: cleared }, { type: "message", message: { role: "toolResult", toolName: "todo", details: old } }];
		await s.events.get("session_tree")!({}, { ...s.ctx, sessionManager: { getBranch: () => branch } });
		expect((await s.run("list")).details).toMatchObject({ todos: [], nextId: 1, revision: 2 });
		expect((await s.run("add", { text: "future" })).details.revision).toBe(3);
	});
	it("reconstructs existing tool-result and command entries, including branch selection", async () => {
		const s = setup(); const { revision: _revision, ...state } = (await s.run("add", { text: "historical" })).details;
		const branch: any[] = [{ type: "message", message: { role: "toolResult", toolName: "todo", details: state } }];
		const ctx = { ...s.ctx, sessionManager: { getBranch: () => branch } };
		await s.events.get("session_start")!({}, ctx); expect((await s.run("list")).details.todos[0].text).toBe("historical");
		branch.push({ type: "custom", customType: "todo-state", data: { ...state, todos: [{ id: 1, text: "nested branch", done: true }] } });
		await s.events.get("session_tree")!({}, ctx); expect((await s.run("list")).details.todos[0].text).toBe("nested branch");
		branch.pop(); await s.events.get("session_tree")!({}, ctx); expect((await s.run("list")).details.todos[0].text).toBe("historical");
		expect((await s.run("add", { text: "new version" })).details.revision).toBe(2);
	});
});
