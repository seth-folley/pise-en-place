import { appendFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { createSubagentWidget } from "../../extensions/orchestration/subagent/widget.ts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext, ExtensionToolContext, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { visibleWidth, type Component } from "@earendil-works/pi-tui";
import coordination from "../../extensions/coordination/index.ts";
import { renderTeamSendCall, renderTeamSendResult } from "../../extensions/coordination/tool-renderer.ts";
import { startBroker } from "../../src/coordination/broker.ts";
import { TeamClient, controlCall } from "../../src/coordination/client.ts";
import { teamPaths } from "../../src/coordination/paths.ts";
import { type Credential, type Message, type Status } from "../../src/coordination/protocol.ts";

type Entry = { type: string; customType?: string; data?: unknown; details?: unknown; id?: string; content?: string };
type Listener = (event: Record<string, unknown>, ctx: ExtensionContext) => unknown;
const cleanups: (() => unknown | Promise<unknown>)[] = [];
afterEach(async () => { for (const fn of cleanups.splice(0).reverse()) await fn(); vi.unstubAllEnvs(); });
function fakeSession(sessionId: string, sessionFile: string, entries: Entry[] = [], flags: Record<string, string | boolean | undefined> = {}) {
    const events = new Map<string, Listener>();
    const tools = new Map<string, ToolDefinition>();
    let command: (args: string, ctx: ExtensionCommandContext) => Promise<void>;
    let commandCompletions: ((prefix: string) => unknown) | undefined;
    let idle = true, approval = true;
    const customPlans: Array<string[] | "hold"> = [];
    let activeCustom: Component | undefined;
    const sendMessage = vi.fn((message: { customType: string; content: string; details: unknown }, _options: unknown) => {
        const entry = { type: "custom_message", id: `entry-${entries.length}`, ...message };
        entries.push(entry); appendFileSync(sessionFile, JSON.stringify(entry) + "\n");
    });
    const appendEntry = vi.fn((customType: string, data: unknown) => {
        const entry = { type: "custom", customType, data };
        entries.push(entry); appendFileSync(sessionFile, JSON.stringify(entry) + "\n");
    });
    const notify = vi.fn(); const setWidget = vi.fn();
    const confirm = vi.fn(async () => approval);
    const registeredFlags = new Map<string, unknown>();
    const getFlag = vi.fn((name: string) => flags[name]);
    const custom = vi.fn(async (factory: Function) => new Promise<unknown>((resolve) => {
        let closed = false;
        const done = (value: unknown) => { if (!closed) { closed = true; activeCustom = undefined; resolve(value); } };
        const theme = { fg: (_key: string, text: string) => text, bold: (text: string) => text };
        activeCustom = factory({ requestRender: vi.fn() }, theme, {}, done);
        const plan = customPlans.shift() ?? ["\x1b"];
        if (plan !== "hold") for (const key of plan) activeCustom?.handleInput?.(key);
    }));
    const context = {
        mode: "tui", hasUI: true, isIdle: () => idle,
        tools: [],
        executeTool: vi.fn<ExtensionToolContext["executeTool"]>(async () => {
            throw new Error("Nested tool execution is not implemented by this fixture");
        }),
        sessionManager: { getSessionId: () => sessionId, getSessionFile: () => sessionFile, getEntries: () => entries },
        ui: { setWidget, notify, custom, confirm, getToolsExpanded: () => false, select: async () => undefined, editor: async () => undefined },
    } as unknown as ExtensionCommandContext & ExtensionToolContext;
    const pi = {
        on(name: string, handler: Listener) { events.set(name, handler); },
        registerFlag(name: string, options: unknown) { registeredFlags.set(name, options); }, getFlag,
        registerTool(tool: ToolDefinition) { tools.set(tool.name, tool); },
        registerCommand(_name: string, definition: { handler: typeof command; getArgumentCompletions?: (prefix: string) => unknown }) { command = definition.handler; commandCompletions = definition.getArgumentCompletions; },
        registerEntryRenderer() {}, registerMessageRenderer() {}, sendMessage, appendEntry,
    } as unknown as ExtensionAPI;
    coordination(pi);
    const emit = async (name: string, event: Record<string, unknown> = {}) => events.get(name)?.(event, context);
    cleanups.push(() => emit("session_shutdown", { reason: "quit" }));
    const execute = (name: string, params: Record<string, unknown>) => tools.get(name)!.execute("call-id", params, undefined, undefined, context);
    return {
        context, emit, entries, tools, sendMessage, notify, setWidget, custom, execute, confirm, registeredFlags, getFlag,
        command: (args: string) => command(args, context), completions: (prefix: string) => commandCompletions?.(prefix),
        setIdle(v: boolean) { idle = v; }, setApproval(v: boolean) { approval = v; },
        planCustom(...plans: Array<string[] | "hold">) { customPlans.push(...plans); },
        customComponent: () => activeCustom,
    };
}
async function setup(flags: Record<string, string | boolean | undefined> = {}, mode: ExtensionContext["mode"] = "tui") {
    const root = mkdtempSync("/tmp/pi-team-ext-"); cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    vi.stubEnv("PI_CODING_AGENT_DIR", root);
    const paths = teamPaths(), broker = await startBroker(paths); cleanups.push(() => broker.stop());
    const file = join(root, "app.jsonl"); writeFileSync(file, "");
    const app = fakeSession("app-session", file, [], flags);
    app.context.mode = mode; app.context.hasUI = mode === "tui" || mode === "rpc";
    expect(app.getFlag).not.toHaveBeenCalled(); // Flags must be read after CLI parsing, not in the factory.
    await app.emit("session_start", { reason: "startup" });
    return { root, paths, broker, file, app };
}
function structuredResult(value: unknown): Record<string, unknown> {
    const result = value as { content: Array<{ text?: string }>; details: unknown };
    const parsed = JSON.parse(result.content[0]?.text ?? "");
    expect(parsed).toEqual(result.details);
    expect(parsed).toMatchObject({ schema: "team-tool-result/v1" });
    return parsed as Record<string, unknown>;
}

describe("Pi extension lifecycle and explicit enrollment boundaries", () => {
    it.each(["tui", "rpc", "print", "json"] as const)("startup flags enroll a worker without confirmation in %s mode", async (mode) => {
        const s = await setup({ "team-room": "catalog", "team-name": "app" }, mode);
        expect([...s.app.registeredFlags.keys()]).toEqual(["team-room", "team-name"]);
        expect(s.app.confirm).not.toHaveBeenCalled();
        expect(structuredResult(await s.app.execute("team_status", {}))).toMatchObject({
            operation: "status", participants: [{ name: "app", role: "worker", presence: "connected" }],
        });
        expect(s.app.entries.filter(entry => entry.customType === "team-binding-v1")).toHaveLength(1);
        expect(JSON.stringify(s.app.entries)).not.toContain('"token"');
        expect(s.app.sendMessage).not.toHaveBeenCalled();
        await s.app.emit("session_start", { reason: "startup" });
        expect(s.app.entries.filter(entry => entry.customType === "team-binding-v1")).toHaveLength(1);
    });
    it.each([
        { "team-room": "catalog" }, { "team-name": "app" },
        { "team-room": "", "team-name": "app" }, { "team-room": "catalog", "team-name": "bad name" },
        { "team-room": "../other", "team-name": "app" }, { "team-room": "catalog", "team-name": "x".repeat(49) },
        { "team-room": "catalog", "team-name": true },
    ])("rejects incomplete/malformed startup flags before broker bootstrap: %j", async (flags) => {
        const root = mkdtempSync("/tmp/pi-team-flags-"); cleanups.push(() => rmSync(root, { recursive: true, force: true }));
        vi.stubEnv("PI_CODING_AGENT_DIR", root);
        const file = join(root, "app.jsonl"); writeFileSync(file, "");
        const app = fakeSession("invalid-session", file, [], flags);
        await expect(app.emit("session_start", { reason: "startup" })).rejects.toThrow(/Team startup enrollment failed/);
        expect(existsSync(teamPaths().control)).toBe(false);
        expect(existsSync(teamPaths().socket)).toBe(false);
        expect(app.entries).toEqual([]);
        expect(app.confirm).not.toHaveBeenCalled();
        await expect(app.execute("team_status", {})).rejects.toThrow(/Not enrolled/);
    });
    it("startup flags never recover an existing name or take over a live binding", async () => {
        const s = await setup({ "team-room": "catalog", "team-name": "app" });
        const file = join(s.root, "duplicate.jsonl"); writeFileSync(file, "");
        const duplicate = fakeSession("duplicate-session", file, [], { "team-room": "catalog", "team-name": "app" });
        await expect(duplicate.emit("session_start", { reason: "startup" })).rejects.toThrow(/Team startup enrollment failed/);
        await s.app.emit("session_shutdown", { reason: "quit" });
        await expect.poll(() => s.broker.store.db.prepare("SELECT connection_id FROM participants WHERE name='app'").get()?.connection_id).toBeNull();
        const offline = fakeSession("offline-session", file, [], { "team-room": "catalog", "team-name": "app" });
        await expect(offline.emit("session_start", { reason: "startup" })).rejects.toThrow(/Team startup enrollment failed/);
        expect(s.broker.store.db.prepare("SELECT session_id,role FROM participants WHERE name='app'").get()).toEqual({ session_id: "app-session", role: "worker" });
        expect(duplicate.entries).toEqual([]); expect(offline.entries).toEqual([]);
    });
    it("reload restores flagged enrollment but session replacement ignores the original flags", async () => {
        const flags = { "team-room": "catalog", "team-name": "app" };
        const s = await setup(flags);
        await s.app.emit("session_shutdown", { reason: "reload" });
        await expect.poll(() => s.broker.store.db.prepare("SELECT connection_id FROM participants WHERE name='app'").get()?.connection_id).toBeNull();
        const reloaded = fakeSession("app-session", s.file, s.app.entries, flags);
        await reloaded.emit("session_start", { reason: "reload" });
        expect(reloaded.getFlag).not.toHaveBeenCalled();
        expect(structuredResult(await reloaded.execute("team_status", {}))).toMatchObject({ operation: "status", participants: [{ name: "app" }] });
        await reloaded.emit("session_shutdown", { reason: "new" });
        const file = join(s.root, "replacement.jsonl"); writeFileSync(file, "");
        for (const reason of ["new", "resume", "fork", "reload"]) {
            const replacement = fakeSession(`replacement-${reason}`, file, s.app.entries, flags);
            await replacement.emit("session_start", { reason });
            expect(replacement.getFlag).not.toHaveBeenCalled();
            await expect(replacement.execute("team_status", {})).rejects.toThrow(/Not enrolled/);
        }
        expect(s.broker.store.db.prepare("SELECT count(*) n FROM participants").get()?.n).toBe(1);
    });
    it("factory/startup do not enroll, open sockets, or trigger model turns", async () => {
        const s = await setup();
        expect(s.app.tools.get("team_send")?.renderCall).toBe(renderTeamSendCall);
        expect(s.app.tools.get("team_send")?.renderResult).toBe(renderTeamSendResult);
        expect(s.app.tools.get("team_status")?.renderResult).toBeUndefined();
        expect(s.app.tools.get("team_read")?.renderResult).toBeUndefined();
        expect(s.app.sendMessage).not.toHaveBeenCalled();
        expect(s.broker.store.db.prepare("SELECT count(*) n FROM participants").get()?.n).toBe(0);
        await expect(s.app.execute("team_status", {})).rejects.toThrow(/Not enrolled/);
        await s.app.command("help"); expect(s.app.entries.length).toBe(1); // TUI-only inspection, not model input.
    });
    it("provides cache-only full-tail command completions", async () => {
        const s = await setup();
        expect(s.app.completions("")).toEqual(expect.arrayContaining([expect.objectContaining({ value: "join" })]));
        await s.app.command("join catalog --name app --role worker");
        expect(s.app.completions("pause ")).toEqual(expect.arrayContaining([expect.objectContaining({ value: "pause local" })]));
        s.app.context.mode = "print";
        await s.app.command("dashboard");
        expect(s.app.notify).toHaveBeenLastCalledWith(expect.stringContaining("Dashboard currently requires interactive TUI"), "error");
    });
    it("/team join works from a fresh directory without a prestarted broker or control key", async () => {
        const root = mkdtempSync("/tmp/pi-team-cold-");
        cleanups.push(() => rmSync(root, { recursive: true, force: true }));
        vi.stubEnv("PI_CODING_AGENT_DIR", root);
        const paths = teamPaths();
        cleanups.push(async () => {
            await controlCall(paths, "stop", {}).catch(() => {});
            await expect.poll(() => { return existsSync(paths.socket); }).toBe(false);
        });
        const file = join(root, "app.jsonl"); writeFileSync(file, "");
        const app = fakeSession("cold-session", file);
        await app.emit("session_start", { reason: "startup" });
        app.setApproval(false); await app.command("join catalog --name app --role worker");
        expect(existsSync(paths.control)).toBe(false);
        app.setApproval(true); await app.command("join catalog --name app --role worker");
        expect(structuredResult(await app.execute("team_status", {}))).toMatchObject({
            operation: "status", participants: [{ name: "app" }],
        });
        expect(app.sendMessage).not.toHaveBeenCalled();
    });
    it("declined or headless enrollment never grants authority", async () => {
        const s = await setup(); s.app.setApproval(false);
        await s.app.command("join catalog --name app --role worker");
        expect(s.broker.store.db.prepare("SELECT count(*) n FROM participants").get()?.n).toBe(0);
        s.app.context.mode = "print";
        await s.app.command("join catalog --name app --role worker");
        expect(s.app.notify).toHaveBeenLastCalledWith(expect.stringContaining("require interactive TUI"), "error");
    });
    it("returns structured status, send, read, and receipt-only acknowledgment results", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        const backend = await controlCall(s.paths, "join", { room: "catalog", name: "backend", role: "worker", sessionId: "backend-session" });
        const status = structuredResult(await s.app.execute("team_status", {}));
        expect(status).toMatchObject({ operation: "status", room: { id: backend.roomId }, selfParticipantId: expect.any(String) });
        await s.app.command("pause local");
        expect(structuredResult(await s.app.execute("team_status", { participantId: backend.participantId }))).toMatchObject({ conditions: ["paused"] });
        await s.app.command("resume local");

        const sendParams = { roomId: backend.roomId, idempotencyKey: "offline-question", recipients: [backend.participantId], type: "question", subject: "Null fields", body: "Can fields be null?" };
        const sent = structuredResult(await s.app.execute("team_send", sendParams));
        expect(sent).toMatchObject({
            operation: "send", acceptance: "stored", conditions: ["waiting_offline"],
            message: { threadId: expect.any(String), deliveries: [{ recipient: { id: backend.participantId }, state: "pending", presence: "disconnected", conditions: ["waiting_offline"] }] },
        });
        const retried = structuredResult(await s.app.execute("team_send", sendParams));
        expect(retried).toMatchObject({ message: { id: (sent.message as { id: string }).id } });

        const client = await TeamClient.connect(s.paths.socket, { roomId: backend.roomId, participantId: backend.participantId, sessionId: backend.sessionId, token: backend.token });
        cleanups.push(() => client.close());
        const appId = status.selfParticipantId as string;
        s.app.setIdle(false);
        const incoming = await client.call("send", { roomId: backend.roomId, idempotencyKey: "reply-needed", recipients: [appId], type: "question", subject: "Need input", body: "Please confirm." });
        const page = structuredResult(await s.app.execute("team_read", { roomId: backend.roomId }));
        expect(page).toMatchObject({ operation: "read", kind: "page", items: [{ id: incoming.id, preview: "Please confirm." }] });
        const full = structuredResult(await s.app.execute("team_read", { roomId: backend.roomId, messageId: incoming.id }));
        expect(full).toMatchObject({ operation: "read", kind: "message", message: { id: incoming.id, body: "Please confirm." } });
        await expect(s.app.execute("team_read", { roomId: backend.roomId, messageId: incoming.id, threadId: incoming.thread_id })).rejects.toThrow(/cannot be combined/);
        const ack = structuredResult(await s.app.execute("team_read", { roomId: backend.roomId, action: "ack", messageId: incoming.id }));
        expect(ack).toMatchObject({ operation: "ack", acknowledgement: "receipt", taskComplete: false, approval: false });
        expect(JSON.stringify([status, sent, page, full, ack])).not.toMatch(/token|sessionId|attemptId|generation|entryId|internal-delivery/);
    });
    it("joins, renders a bounded widget, reads without wakeups and manually inserts one message", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        const b = await controlCall(s.paths, "join", { room: "catalog", name: "backend", role: "worker", sessionId: "backend-session" });
        const client = await TeamClient.connect(s.paths.socket, { roomId: b.roomId, participantId: b.participantId, sessionId: b.sessionId, token: b.token }); cleanups.push(() => client.close());
        const status = await client.call("status", { roomId: b.roomId }); const app = status.participants.find((p) => p.name === "app")!;
        const m = await client.call("send", { roomId: b.roomId, idempotencyKey: "q", recipients: [app.id], type: "question", subject: "Null fields", body: "Can fields be null?" });
        await s.app.command("inbox"); await s.app.command(`read ${m.id}`);
        expect(s.app.sendMessage).not.toHaveBeenCalled();
        s.app.setIdle(false); await s.app.command(`deliver ${m.id}`);
        expect(s.app.notify).toHaveBeenLastCalledWith(expect.stringContaining("idle and unpaused"), "error");
        expect(s.app.sendMessage).not.toHaveBeenCalled();
        s.app.setIdle(true); await s.app.command(`deliver ${m.id}`);
        expect(s.app.sendMessage).toHaveBeenCalledOnce();
        expect(s.app.sendMessage.mock.calls[0][1]).toEqual({ deliverAs: "followUp", triggerTurn: false });
        const saved = await client.call("read", { roomId: b.roomId, messageId: m.id }); expect(saved.deliveries[0].state).toBe("recorded");
        const factory = [...s.app.setWidget.mock.calls].reverse().find((args) => typeof args[1] === "function")![1];
        for (const color of ["dark", "light"]) {
            const theme = {
                fg: (_key: string, text: string) => `\x1b[${color === "dark" ? 32 : 34}m${text}\x1b[0m`,
                bold: (text: string) => `\x1b[1m${text}\x1b[22m`,
            };
            const component = factory({}, theme);
            for (const width of [0, 1, 3, 4, 12, 40, 80]) {
                const lines = component.render(width); expect(lines.length).toBeLessThanOrEqual(8);
                for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
                if (width >= 4) {
                    const plain = lines.map(stripVTControlCharacters);
                    expect(plain[0]).toMatch(/^╭─.*╮$/);
                    expect(plain.at(-1)).toBe(`╰${"─".repeat(width - 2)}╯`);
                    if (width >= 5) expect(plain.at(-1)).toBe(createSubagentWidget([])({}, theme).render(width).at(-1));
                    for (const line of plain.slice(1, -1)) expect(line).toMatch(/^│ .* │$/);
                    for (const line of lines) expect(visibleWidth(line)).toBe(width);
                }
            }
        }
        // Membership entries, status, and agent-facing schemas never expose control credentials.
        expect(JSON.stringify(s.app.entries)).not.toContain('"token"');
        const schemas = JSON.stringify([...s.app.tools.values()].map((tool) => tool.parameters));
        expect(schemas).not.toMatch(/token|control|credential/i);
    });
    it("forwards settlement cancellation even after a successful-looking agent_end", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        const b = await controlCall(s.paths, "join", { room: "catalog", name: "backend", role: "worker", sessionId: "backend-session" });
        const client = await TeamClient.connect(s.paths.socket, { roomId: b.roomId, participantId: b.participantId, sessionId: b.sessionId, token: b.token });
        cleanups.push(() => client.close());
        const status = await client.call("status", { roomId: b.roomId });
        await client.call("send", { roomId: b.roomId, idempotencyKey: "settlement-abort", recipients: [status.participants.find(p => p.name === "app")!.id], type: "question", subject: "Abort", body: "Existing assignment" });
        await expect.poll(() => s.app.sendMessage.mock.calls.length).toBe(1);
        s.app.setIdle(false); await s.app.emit("agent_start");
        await s.app.emit("agent_end", { messages: [{ role: "assistant", stopReason: "stop" }] });
        s.app.setIdle(true); await s.app.emit("agent_settled", { aborted: true });
        expect(s.broker.store.db.prepare("SELECT state,outcome FROM activations").get()).toMatchObject({ state: "uncertain", outcome: "aborted" });
    });
    it("automatic delivery waits for all nested user prompts to close", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        const b = await controlCall(s.paths, "join", { room: "catalog", name: "backend", role: "worker", sessionId: "backend-session" });
        const client = await TeamClient.connect(s.paths.socket, { roomId: b.roomId, participantId: b.participantId, sessionId: b.sessionId, token: b.token }); cleanups.push(() => client.close());
        const status = await client.call("status", { roomId: b.roomId });
        await s.app.emit("ui_prompt_start"); await s.app.emit("ui_prompt_start");
        await client.call("send", { roomId: b.roomId, idempotencyKey: "nested-ui", recipients: [status.participants.find((p) => p.name === "app")!.id], type: "question", subject: "UI", body: "Need input" });
        await s.app.emit("ui_prompt_end");
        await new Promise((r) => setTimeout(r, 300)); expect(s.app.sendMessage).not.toHaveBeenCalled();
        await s.app.emit("ui_prompt_end");
        await expect.poll(() => s.app.sendMessage.mock.calls.length).toBe(1);
        expect(s.app.sendMessage.mock.calls[0][1]).toEqual({ deliverAs: "followUp", triggerTurn: true });
    });
    it("disposes the dashboard overlay before opening an existing confirmation", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        s.app.planCustom(["\x1b[B", "\x1b[B", "\x1b[B", "\x1b[B", "\r"], ["\x1b"]);
        const confirm = vi.fn(async () => {
            expect(s.app.customComponent()).toBeUndefined();
            return true;
        });
        s.app.context.ui.confirm = confirm;
        await s.app.command("dashboard");
        expect(confirm).toHaveBeenCalledOnce();
        expect(s.broker.store.db.prepare("SELECT paused FROM participants WHERE name='app'").get()?.paused).toBe(1);
    });
    it("holds automatic delivery until the complete dashboard flow closes", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        const b = await controlCall(s.paths, "join", { room: "catalog", name: "backend", role: "worker", sessionId: "backend-session" });
        const client = await TeamClient.connect(s.paths.socket, { roomId: b.roomId, participantId: b.participantId, sessionId: b.sessionId, token: b.token }); cleanups.push(() => client.close());
        const teamStatus = await client.call("status", { roomId: b.roomId });
        const appId = teamStatus.participants.find((participant) => participant.name === "app")!.id;
        s.app.planCustom("hold");
        const dashboard = s.app.command("dashboard");
        await expect.poll(() => s.app.customComponent()).toBeTruthy();
        await client.call("send", { roomId: b.roomId, idempotencyKey: "during-dashboard", recipients: [appId], type: "question", subject: "Wait", body: "Do not wake yet" });
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(s.app.sendMessage).not.toHaveBeenCalled();
        s.app.customComponent()!.handleInput?.("\x1b");
        await dashboard;
        await expect.poll(() => s.app.sendMessage.mock.calls.length).toBe(1);
        expect(s.app.sendMessage.mock.calls[0][1]).toEqual({ deliverAs: "followUp", triggerTurn: true });
    });
    it("stops an open dashboard after session runtime replacement", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        s.app.planCustom("hold");
        const dashboard = s.app.command("dashboard");
        await expect.poll(() => s.app.customComponent()).toBeTruthy();
        await s.app.emit("session_shutdown", { reason: "new" });
        s.app.customComponent()!.handleInput?.("\x1b");
        await dashboard;
        expect(s.app.completions("")).toEqual(expect.arrayContaining([expect.objectContaining({ value: "join" })]));
        expect(s.app.sendMessage).not.toHaveBeenCalled();
    });
    it("reload restores the same binding and session replacement never inherits enrollment", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        await s.app.emit("session_shutdown", { reason: "reload" });
        // Wait for broker-side socket close; no live takeover is permitted.
        await expect.poll(() => s.broker.store.db.prepare("SELECT connection_id FROM participants WHERE name='app'").get()?.connection_id).toBeNull();
        const reloaded = fakeSession("app-session", s.file, s.app.entries);
        await reloaded.emit("session_start", { reason: "reload" });
        expect(structuredResult(await reloaded.execute("team_status", {}))).toMatchObject({ operation: "status", participants: [{ name: "app" }] });
        await reloaded.emit("session_shutdown", { reason: "fork" });
        const forkFile = join(s.root, "fork.jsonl"); writeFileSync(forkFile, "");
        for (const reason of ["new", "resume", "fork", "startup"]) {
            const replacement = fakeSession(`replacement-${reason}`, forkFile, s.app.entries);
            await replacement.emit("session_start", { reason });
            await expect(replacement.execute("team_status", {})).rejects.toThrow(/Not enrolled/);
        }
    });
    it("room-local pause/resume cannot start a model; unavailable sessions can detach", async () => {
        const s = await setup(); await s.app.command("join catalog --name app --role worker");
        await s.app.command("pause local"); expect(s.broker.store.db.prepare("SELECT paused FROM participants WHERE name='app'").get()?.paused).toBe(1);
        expect(structuredResult(await s.app.execute("team_status", {}))).toMatchObject({ conditions: ["paused"] });
        await s.app.command("resume local"); expect(s.broker.store.db.prepare("SELECT paused FROM participants WHERE name='app'").get()?.paused).toBe(0);
        expect(structuredResult(await s.app.execute("team_status", {}))).toMatchObject({ conditions: [] });
        await s.broker.stop(); await new Promise((r) => setTimeout(r, 20));
        await s.app.command("status");
        expect(JSON.stringify(s.app.entries)).toContain("cached presence STALE");
        await s.app.command("leave"); await expect(s.app.execute("team_status", {})).rejects.toThrow(/Not enrolled/);
        expect(s.app.sendMessage).not.toHaveBeenCalled();
    });
});
