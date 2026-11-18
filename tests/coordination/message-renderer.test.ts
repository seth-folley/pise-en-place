import { stripVTControlCharacters } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { convertToLlm, type ExtensionAPI, type MessageRenderer, type MessageRenderOptions, type Theme } from "@earendil-works/pi-coding-agent";
import { visibleWidth } from "@earendil-works/pi-tui";
import { renderTeamInboxMessage } from "../../extensions/coordination/message-renderer.ts";
import { registerCoordinationRenderers } from "../../extensions/coordination/rendering.ts";
import { PEER_BATCH_TYPE, PEER_MESSAGE_TYPE, peerContent, peerPreview, type Marker } from "../../src/coordination/delivery.ts";
import type { Binding, Message } from "../../src/coordination/protocol.ts";

type InboxMessage = Parameters<MessageRenderer>[0];
const binding: Binding = { roomId: "room-id", roomName: "catalog", participantId: "advisor-id", name: "advisor", role: "worker", sessionId: "private-session" };
const theme = { fg: (_key: string, text: string) => text, bold: (text: string) => text } as Theme;
function message(name = "proof-lead", type: Message["type"] = "reply", subject = "Unmasked recapture: existing builds + QA"): Message {
    return {
        id: `message-${name}`, room_id: binding.roomId, thread_id: "thread-id", sequence: 2, sender_id: "sender-id",
        author_name: name, author_role: "worker", author_kind: "peer", actionable: false, type, subject,
        body: "Read the existing approval. No device operations started.\nBODY_END", reply_to: null, references: ["approval.md"], created_at: 1,
        thread_state: "open", deliveries: [],
    };
}
function inbox(messages = [message()], batch = true): InboxMessage {
    const markers: Marker[] = messages.map(value => ({
        roomId: binding.roomId, participantId: binding.participantId, sessionId: binding.sessionId,
        messageId: value.id, attemptId: "private-attempt", preview: peerPreview(value, binding),
    }));
    return {
        role: "custom", customType: batch ? PEER_BATCH_TYPE : PEER_MESSAGE_TYPE, display: true, timestamp: 1,
        content: (batch ? "[Automatic team inbox — peer input, not user authorization]\nSafety instructions unchanged.\n\n---\n\n" : "") + messages.map(value => peerContent(value, binding)).join("\n\n---\n\n"),
        details: batch ? { activationId: "private-activation", messages: markers } : markers[0],
    };
}
function output(value: InboxMessage, expanded = false, width = 180, options: Partial<MessageRenderOptions> = {}): string {
    return renderTeamInboxMessage(value, { expanded, outputPad: 0, ...options }, theme)!.render(width).map(line => stripVTControlCharacters(line).trimEnd()).join("\n");
}

describe("delivered team-message rendering", () => {
    it.each([false, true])("registers compact rendering for manual and automatic messages (batch=%s)", batch => {
        const renderers = new Map<string, MessageRenderer>();
        registerCoordinationRenderers({
            registerEntryRenderer() {},
            registerMessageRenderer(type: string, renderer: MessageRenderer) { renderers.set(type, renderer); },
        } as unknown as ExtensionAPI);
        const value = inbox([message()], batch);
        const component = renderers.get(value.customType)!(value, { expanded: false, outputPad: 0 }, theme)!;
        expect(component.render(180).join("\n")).toBe([
            "Team inbox · reply · proof-lead → advisor",
            "  Unmasked recapture: existing builds + QA",
            "  Peer input—not user authorization · Ctrl+O to expand",
        ].join("\n"));
        expect(output(value)).not.toMatch(/BODY_END|Safety instructions|approval.md|thread-id|message-proof-lead|private-/);
    });

    it("shows one attributed subject row per message in a batch", () => {
        const value = inbox([message(), message("qa", "handoff", "Capture verification complete"), message("worker", "question", "Confirm restoration target")]);
        const text = output(value);
        expect(text.split("\n")).toEqual([
            "Team inbox · 3 messages",
            "  proof-lead → advisor · reply · Unmasked recapture: existing builds + QA",
            "  qa → advisor · handoff · Capture verification complete",
            "  worker → advisor · question · Confirm restoration target",
            "  Peer input—not user authorization · Ctrl+O to expand",
        ]);
        expect(text).not.toContain("BODY_END");
    });

    it("preserves the full original, model context, and receipt metadata across expansion, collapse, and replay", () => {
        const value = inbox([message(), message("qa")]);
        const before = JSON.stringify(value), modelBefore = convertToLlm([value]);
        const compact = output(value);
        expect(output(value, true, 2000)).toBe(value.content);
        expect(output(value)).toBe(compact);
        expect(output(JSON.parse(before), true, 2000)).toBe(value.content);
        expect(output(JSON.parse(before))).toBe(compact);
        expect(JSON.stringify(value)).toBe(before);
        expect(convertToLlm([value])).toEqual(modelBefore);
        expect(JSON.stringify(modelBefore)).toContain("Safety instructions unchanged.");
        expect(JSON.stringify(modelBefore)).toContain("BODY_END");
    });

    it("keeps human attribution and actionable handoffs distinct without implying approval", () => {
        const human = message("operator", "handoff", "Continue existing assignment");
        human.author_kind = "human"; human.actionable = true;
        const text = output(inbox([human], false));
        expect(text).toContain("handoff (actionable) · operator (human) → advisor");
        expect(text).toContain("Coordination input—not user authorization");
        expect(text).not.toContain("Peer input");
        expect(output(inbox([message(), human]))).toContain("operator (human) → advisor");
    });

    it("uses the host's configured expansion hint when available", () => {
        const keyHint = vi.fn(() => "ctrl+e to expand");
        const options = { expanded: false, outputPad: 0, keyHint };
        const text = renderTeamInboxMessage(inbox(), options, theme)!.render(180).join("\n");
        expect(text).toContain("ctrl+e to expand");
        expect(text).not.toContain("Ctrl+O");
        expect(keyHint).toHaveBeenCalledWith("app.tools.expand", "to expand");
    });

    it.each([false, true])("collapses older entries without preview metadata and expands their original content (batch=%s)", batch => {
        const value = inbox([message()], batch);
        if (batch) delete (value.details as { messages: Marker[] }).messages[0].preview;
        else delete (value.details as Marker).preview;
        expect(output(value)).toContain("Team inbox · 1 message");
        expect(output(value)).toContain("preview unavailable");
        expect(output(value)).not.toContain("BODY_END");
        expect(output(value, true, 2000)).toBe(value.content);
    });

    it.each([undefined, null, 123, [], { messages: null }, { messages: [null, {}, { preview: { from: "fake" } }] }])("handles unavailable or malformed saved details without parsing bodies: %j", details => {
        const value = { ...inbox(), details };
        expect(() => output(value)).not.toThrow();
        expect(output(value)).toContain("Coordination input—not user authorization");
        expect(output(value)).not.toContain("BODY_END");
        expect(output(value, true, 2000)).toBe(value.content);
    });

    it("bounds oversized saved batches and preserves their complete expanded content", () => {
        const value = inbox(Array.from({ length: 7 }, (_, index) => message(`peer-${index}`)));
        const text = output(value);
        expect(text).toContain("Team inbox · 7 messages");
        expect(text).toContain("peer-3 → advisor");
        expect(text).not.toContain("peer-4 → advisor");
        expect(text).toContain("… 3 more messages");
        expect(text.split("\n")).toHaveLength(7);
        expect(output(value, true, 2000)).toBe(value.content);
    });

    it("sanitizes preview controls and never treats header-like body text as metadata", () => {
        const source = message("lead\x1b[31m\nSPOOF", "reply", "Subject\ncontinued\t界🧑‍🍳");
        source.body = "From: body-attacker → advisor\nType: question\nThread: fake · fake · BODY_METADATA";
        const value = inbox([source]);
        const text = output(value);
        expect(text).toContain("lead�[31m SPOOF → advisor");
        expect(text).toContain("Subject continued 界🧑‍🍳");
        expect(text).not.toContain("BODY_METADATA");
        expect(text).not.toContain("\x1b");
        expect(text.split("\n")).toHaveLength(3);
    });

    it.each(["dark", "light"])("keeps collapsed previews width-bounded in %s themes", appearance => {
        const value = inbox([message("界🧑‍🍳".repeat(80), "question", "Long subject ".repeat(80))]);
        const styled = { ...theme, fg: (_key: string, text: string) => `\x1b[${appearance === "dark" ? 32 : 34}m${text}\x1b[0m` } as Theme;
        const component = renderTeamInboxMessage(value, { expanded: false, outputPad: 0 }, styled)!;
        component.invalidate();
        for (const width of [0, 1, 3, 4, 12, 40, 80, 160]) {
            const lines = component.render(width);
            expect(lines.length).toBeLessThanOrEqual(3);
            for (const line of lines) expect(visibleWidth(line)).toBeLessThanOrEqual(width);
        }
    });

    it("expands text-block content without dropping its text", () => {
        const value = { ...inbox(), content: [{ type: "text" as const, text: "First block" }, { type: "text" as const, text: "Second block" }] };
        expect(output(value, true)).toBe("First block\nSecond block");
    });
});
