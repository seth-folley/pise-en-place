import { stripVTControlCharacters } from "node:util";
import { describe, expect, it, vi } from "vitest";
import type { ExtensionContext, Theme } from "@earendil-works/pi-coding-agent";
import { visibleWidth, type Component, type TUI } from "@earendil-works/pi-tui";
import { renderWidget } from "../../extensions/coordination/rendering.ts";
import { widgetLines } from "../../src/coordination/presentation.ts";
import type { Binding, Status } from "../../src/coordination/protocol.ts";

const binding: Binding = { roomId: "room-1", roomName: "catalog", participantId: "peer-0", name: "Peer-0", role: "worker", sessionId: "session" };
function status(): Status {
    return {
        room: { id: binding.roomId, name: binding.roomName, paused: 0 }, you: binding.participantId,
        questions: 1, discussions: 2, attention: 3, observedAt: 1,
        automation: { roomUsed: 0, roomLimit: 100, threadLimit: null, blocked: 0 },
        participants: Array.from({ length: 8 }, (_, index) => ({
            id: `peer-${index}`, room_id: binding.roomId, name: `Peer-${index}`, role: "worker",
            joined: index === 7 ? 0 : 1, paused: 0, runtime: "idle", last_seen: 1,
            summary: "", blocker: "", pause_reason: "", pause_kind: "none", eligiblePending: 0,
            presence: index === 7 ? "left" : "connected", pending: 0, unread: 0, needsReply: 0, workTruncated: false,
        })),
    };
}
function setup(mode: ExtensionContext["mode"] = "tui", appearance = "dark") {
    const setWidget = vi.fn();
    const getToolsExpanded = vi.fn(() => false);
    const context = { mode, hasUI: mode === "tui" || mode === "rpc", ui: { setWidget, getToolsExpanded } } as unknown as ExtensionContext;
    const theme = {
        fg: (_color: string, text: string) => `\x1b[${appearance === "dark" ? 32 : 34}m${text}\x1b[0m`,
        bold: (text: string) => `\x1b[1m${text}\x1b[22m`,
    } as Theme;
    return {
        context, setWidget, getToolsExpanded,
        component: () => (setWidget.mock.calls.at(-1)![1] as (tui: TUI, theme: Theme) => Component)({} as TUI, theme),
    };
}
function plain(component: Component): string { return component.render(160).map(stripVTControlCharacters).join("\n"); }

describe("team widget tool expansion", () => {
    it("expands and collapses the same component using current tool state without replacing the widget", () => {
        const s = setup();
        renderWidget(s.context, binding, status(), true);
        const component = s.component();
        const compact = plain(component);
        expect(compact).toContain("Peer-0 (you)");
        expect(compact).toContain("Peer-3");
        expect(compact).not.toContain("Peer-4");
        expect(compact).toContain("… 3 more participants · Ctrl+O to expand");

        s.getToolsExpanded.mockReturnValue(true);
        const expanded = plain(component);
        for (let index = 0; index < 7; index++) expect(expanded).toContain(`Peer-${index}`);
        expect(expanded).not.toContain("Peer-7");
        expect(expanded).not.toContain("more participants");
        expect(expanded).not.toContain("Ctrl+O to expand");
        expect(expanded).toContain("7/7 connected");
        expect(expanded).toContain("1 requests · 2 threads · 3 attention");

        s.getToolsExpanded.mockReturnValue(false);
        expect(plain(component)).toBe(compact);
        expect(s.setWidget).toHaveBeenCalledOnce();
    });

    it.each(["dark", "light"])("honors already-expanded state and keeps rows width-bounded in %s themes", (appearance) => {
        const s = setup("tui", appearance);
        s.getToolsExpanded.mockReturnValue(true);
        const snapshot = status();
        snapshot.participants[6].name = "Agent-界-🧑‍🍳-".repeat(8);
        renderWidget(s.context, binding, snapshot, true);
        const component = s.component();
        for (const width of [0, 1, 3, 4, 12, 40, 80, 160]) {
            const lines = component.render(width);
            for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
            if (width >= 4) {
                expect(stripVTControlCharacters(lines[0])).toMatch(/^╭─.*╮$/);
                expect(stripVTControlCharacters(lines.at(-1)!)).toBe(`╰${"─".repeat(width - 2)}╯`);
            }
        }
        expect(plain(component)).toContain("Agent-界-🧑‍🍳-");
    });

    it("preserves stale presence, pause warnings, and recovery when expanded", () => {
        const snapshot = status();
        Object.assign(snapshot.participants[6], { paused: 1, eligiblePending: 2, needsReply: 1 });
        const lines = widgetLines(snapshot, true, binding.roomName, true, true).join("\n");
        expect(lines).toContain("STALE");
        expect(lines).toContain("LOCAL HOLD");
        expect(lines).toContain("Peer-6 · unknown · AUTO PAUSED · 2 eligible waiting · 1 needs reply");
        expect(lines).not.toContain("· idle");
        expect(lines).toContain("/team resume local");
        expect(lines).toContain("3 attention (cached)");
    });

    it("keeps small teams and unavailable status unchanged across expansion", () => {
        const snapshot = status();
        snapshot.participants = snapshot.participants.slice(0, 3);
        for (const value of [snapshot, undefined]) {
            expect(widgetLines(value, false, binding.roomName, false, true)).toEqual(widgetLines(value, false, binding.roomName));
        }
    });

    it("keeps RPC output compact without consulting TUI expansion", () => {
        const s = setup("rpc");
        s.getToolsExpanded.mockReturnValue(true);
        renderWidget(s.context, binding, status(), true);
        expect(s.setWidget.mock.calls[0][1]).toEqual(widgetLines(status(), false, binding.roomName));
        expect(JSON.stringify(s.setWidget.mock.calls[0][1])).not.toContain("Ctrl+O to expand");
        expect(s.getToolsExpanded).not.toHaveBeenCalled();
    });

    it("does not render without UI or enrollment", () => {
        const s = setup("json");
        renderWidget(s.context, binding, status(), true);
        expect(s.setWidget).not.toHaveBeenCalled();
        s.context.hasUI = true;
        renderWidget(s.context, undefined, status(), true);
        expect(s.setWidget).toHaveBeenCalledWith(expect.any(String), undefined);
        expect(s.getToolsExpanded).not.toHaveBeenCalled();
    });
});
