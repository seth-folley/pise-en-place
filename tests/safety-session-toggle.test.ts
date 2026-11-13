import { createEventBus } from "@earendil-works/pi-coding-agent";
import { describe, expect, it, vi } from "vitest";
import { SAFETY_STATUS_EVENT, SAFETY_STATUS_REQUEST } from "../src/shared/safety-status.ts";
import safetyExtension from "../extensions/safety/index.ts";

type Entry = { type: "custom"; customType: string; data: unknown };

function harness(initialBranch: Entry[] = [], startupMode?: string | boolean) {
    const handlers: Record<string, (event: any, ctx: any) => Promise<any>> = {};
    const commands: Record<string, { handler: (args: string, ctx: any) => Promise<void> }> = {};
    const shortcuts: Record<string, { handler: (ctx: any) => Promise<void> | void }> = {};
    const branch = [...initialBranch];
    const notify = vi.fn();
    const select = vi.fn(async () => "Block");
    const confirm = vi.fn(async () => false);
    const events = createEventBus();
    const registerFlag = vi.fn();
    const getFlag = vi.fn(() => startupMode);
    const ctx = { hasUI: true, ui: { notify, select, confirm }, sessionManager: { getBranch: () => branch, getSessionId: () => "one" } };
    safetyExtension({
        events, registerFlag, getFlag,
        on: (name: string, handler: any) => { handlers[name] = handler; },
        registerCommand: (name: string, command: any) => { commands[name] = command; },
        registerShortcut: (key: string, shortcut: any) => { shortcuts[key] = shortcut; },
        appendEntry: (customType: string, data: unknown) => { branch.push({ type: "custom", customType, data }); },
    } as any);
    return { events, handlers, commands, shortcuts, branch, ctx, notify, select, confirm, registerFlag, getFlag };
}

const bash = { toolName: "bash", input: { command: "rm generated/output" } };
const write = { toolName: "write", input: { path: "/etc/example.conf" } };

describe("safety startup flag", () => {
    it.each([true, false])("--safety off bypasses direct/nested tools and user bash without confirmation (hasUI: %s)", async (hasUI) => {
        const h = harness([], "off");
        h.ctx.hasUI = hasUI;
        expect(h.registerFlag).toHaveBeenCalledWith("safety", expect.objectContaining({ type: "string" }));
        expect(h.getFlag).not.toHaveBeenCalled();
        const receive = vi.fn(); h.events.on(SAFETY_STATUS_EVENT, receive);
        await h.handlers.session_start({ reason: "startup" }, h.ctx);
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: false });
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("OFF"), "warning");
        for (const event of [bash, write, { ...write, toolName: "edit" }, { ...bash, parentToolCallId: "parent" }]) {
            expect(await h.handlers.tool_call(event, h.ctx)).toBeUndefined();
        }
        expect(await h.handlers.user_bash({ command: "rm generated/output" }, h.ctx)).toBeUndefined();
        expect(h.select).not.toHaveBeenCalled(); expect(h.confirm).not.toHaveBeenCalled();
        expect(h.branch).toEqual([{ type: "custom", customType: "pise-en-place:safety-mode", data: { version: 1, promptsEnabled: false } }]);
        await h.commands.safety.handler("toggle", h.ctx);
        expect(await h.handlers.tool_call(bash, h.ctx)).toMatchObject({ block: true });
    });

    it("--safety on overrides a saved off mode on process startup", async () => {
        const h = harness([{ type: "custom", customType: "pise-en-place:safety-mode", data: { version: 1, promptsEnabled: false } }], "on");
        await h.handlers.session_start({ reason: "startup" }, h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("ON"), "info");
        expect(h.branch.at(-1)?.data).toEqual({ version: 1, promptsEnabled: true });
        expect(await h.handlers.tool_call(write, h.ctx)).toMatchObject({ block: true });
    });

    it.each(["bad", "", "OFF", true])("rejects an invalid --safety value without changing the restored mode: %j", async (mode) => {
        for (const enabled of [true, false]) {
            const branch: Entry[] = [{ type: "custom", customType: "pise-en-place:safety-mode", data: { version: 1, promptsEnabled: enabled } }];
            const h = harness(branch, mode);
            await expect(h.handlers.session_start({ reason: "startup" }, h.ctx)).rejects.toThrow(/Usage: --safety on\|off/);
            expect(h.branch).toEqual(branch);
            expect((await h.handlers.tool_call(bash, h.ctx))?.block).toBe(enabled ? true : undefined);
        }
    });

    it("does not reapply retained flags after toggles, reload, session replacement, or branch navigation", async () => {
        const h = harness([], "off");
        await h.handlers.session_start({ reason: "startup" }, h.ctx);
        await h.commands.safety.handler("toggle", h.ctx);
        await h.handlers.session_start({ reason: "startup" }, h.ctx);
        expect(h.getFlag).toHaveBeenCalledOnce();
        expect(h.branch).toHaveLength(2);
        const reload = harness(h.branch, "off");
        await reload.handlers.session_start({ reason: "reload" }, reload.ctx);
        expect(reload.getFlag).not.toHaveBeenCalled();
        expect(await reload.handlers.tool_call(bash, reload.ctx)).toMatchObject({ block: true });
        for (const reason of ["new", "resume", "fork"]) {
            const replacement = harness([], "off");
            await replacement.handlers.session_start({ reason }, replacement.ctx);
            expect(replacement.getFlag).not.toHaveBeenCalled();
            expect(replacement.branch).toEqual([]);
            expect(await replacement.handlers.tool_call(bash, replacement.ctx)).toBeUndefined();
        }
        h.branch.length = 0;
        await h.handlers.session_tree({}, h.ctx);
        expect(await h.handlers.tool_call(bash, h.ctx)).toBeUndefined();
    });

    it.each(["off", "on"])("restores saved %s mode without a flag and defaults fresh startup to off", async (mode) => {
        const h = harness([], mode);
        await h.handlers.session_start({ reason: "startup" }, h.ctx);
        const resumed = harness(h.branch);
        await resumed.handlers.session_start({ reason: "startup" }, resumed.ctx);
        expect((await resumed.handlers.tool_call(bash, resumed.ctx))?.block).toBe(mode === "on" ? true : undefined);
        const fresh = harness();
        await fresh.handlers.session_start({ reason: "startup" }, fresh.ctx);
        expect(await fresh.handlers.tool_call(bash, fresh.ctx)).toBeUndefined();
        expect(fresh.branch).toEqual([]);
    });
});

describe("session safety toggle", () => {
    it("toggles immediately via Alt+Shift+S without confirmation and shares command state", async () => {
        const h = harness([{ type: "custom", customType: "pise-en-place:safety-mode", data: { version: 1, promptsEnabled: true } }]);
        const receive = vi.fn();
        h.events.on(SAFETY_STATUS_EVENT, receive);
        await h.handlers.session_start({}, h.ctx);

        await h.shortcuts["alt+shift+s"].handler(h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("OFF"), "warning");
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: false });
        expect(await h.handlers.tool_call(bash, h.ctx)).toBeUndefined();
        expect(await h.handlers.tool_call(write, h.ctx)).toBeUndefined();
        await h.commands.safety.handler("", h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("OFF"), "warning");

        const reloaded = harness(h.branch);
        await reloaded.handlers.session_start({}, reloaded.ctx);
        expect(await reloaded.handlers.tool_call(bash, reloaded.ctx)).toBeUndefined();

        await h.shortcuts["alt+shift+s"].handler(h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("ON"), "info");
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: true });
        expect(h.select).not.toHaveBeenCalled();
        expect(h.confirm).not.toHaveBeenCalled();
        expect(await h.handlers.tool_call(bash, h.ctx)).toMatchObject({ block: true });
        expect(h.branch.filter((entry) => entry.customType === "pise-en-place:safety-mode").map((entry) => entry.data)).toEqual([
            { version: 1, promptsEnabled: true },
            { version: 1, promptsEnabled: false },
            { version: 1, promptsEnabled: true },
        ]);

        await h.commands.safety.handler("toggle", h.ctx);
        expect(await h.handlers.tool_call(bash, h.ctx)).toBeUndefined();
    });

    it("publishes the actual state on start, toggle, restore and matching footer requests", async () => {
        const h = harness();
        const receive = vi.fn();
        h.events.on(SAFETY_STATUS_EVENT, receive);
        h.events.emit(SAFETY_STATUS_REQUEST, "one");
        expect(receive).not.toHaveBeenCalled();
        await h.handlers.session_start({}, h.ctx);
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: false });
        await h.commands.safety.handler("toggle", h.ctx);
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: true });
        receive.mockClear();
        h.events.emit(SAFETY_STATUS_REQUEST, "other");
        expect(receive).not.toHaveBeenCalled();
        h.events.emit(SAFETY_STATUS_REQUEST, "one");
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: true });
        await h.handlers.session_start({}, h.ctx); // reload/resume retains the branch mode
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: true });
        h.branch.length = 0;
        await h.handlers.session_tree({}, h.ctx);
        expect(receive).toHaveBeenLastCalledWith({ sessionId: "one", promptsEnabled: false });
        await h.handlers.session_shutdown({}, h.ctx);
        receive.mockClear();
        h.events.emit(SAFETY_STATUS_REQUEST, "one");
        expect(receive).not.toHaveBeenCalled();
    });

    it.each([true, false])("defaults to off and enables checks when toggled on (hasUI: %s)", async (hasUI) => {
        const h = harness();
        h.ctx.hasUI = hasUI;
        await h.handlers.session_start({}, h.ctx);
        await h.commands.safety.handler("", h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith(expect.stringContaining("OFF"), "warning");
        expect(await h.handlers.tool_call(bash, h.ctx)).toBeUndefined();
        expect(await h.handlers.tool_call(write, h.ctx)).toBeUndefined();
        expect(await h.handlers.user_bash({ command: "rm generated/output" }, h.ctx)).toBeUndefined();
        expect(await h.handlers.tool_call({ ...bash, parentToolCallId: "parent" }, h.ctx)).toBeUndefined();
        expect(await h.handlers.tool_call({ ...write, toolName: "edit" }, h.ctx)).toBeUndefined();
        expect(h.select).not.toHaveBeenCalled();
        expect(h.confirm).not.toHaveBeenCalled();
        expect(h.branch).toEqual([]);

        await h.commands.safety.handler("toggle", h.ctx);
        expect(await h.handlers.tool_call(bash, h.ctx)).toMatchObject({ block: true });
        expect(await h.handlers.tool_call(write, h.ctx)).toMatchObject({ block: true });
        expect(h.select).toHaveBeenCalledTimes(hasUI ? 1 : 0);
        expect(h.confirm).toHaveBeenCalledTimes(hasUI ? 1 : 0);
        expect(h.branch.filter((entry) => entry.customType === "pise-en-place:safety-mode").map((entry) => entry.data)).toEqual([
            { version: 1, promptsEnabled: true },
        ]);
    });

    it("restores the active branch on reload and resets on new sessions or branches", async () => {
        const previous = harness();
        await previous.handlers.session_start({}, previous.ctx);
        await previous.commands.safety.handler("toggle", previous.ctx);

        const reloaded = harness(previous.branch);
        await reloaded.handlers.session_start({}, reloaded.ctx);
        expect(await reloaded.handlers.tool_call(bash, reloaded.ctx)).toMatchObject({ block: true });

        reloaded.branch.length = 0;
        await reloaded.handlers.session_tree({}, reloaded.ctx);
        expect(await reloaded.handlers.tool_call(bash, reloaded.ctx)).toBeUndefined();
        await reloaded.handlers.session_start({}, reloaded.ctx);
        expect(await reloaded.handlers.tool_call(bash, reloaded.ctx)).toBeUndefined();
    });

    it("rejects unknown arguments without changing safety state", async () => {
        const h = harness();
        await h.handlers.session_start({}, h.ctx);
        await h.commands.safety.handler("off", h.ctx);
        expect(h.notify).toHaveBeenLastCalledWith("Usage: /safety [toggle]", "warning");
        expect(await h.handlers.tool_call(bash, h.ctx)).toBeUndefined();
    });
});
