import { stripVTControlCharacters } from "node:util";
import { describe, expect, it } from "vitest";
import { visibleWidth } from "@earendil-works/pi-tui";
import { renderTeamSendCall, renderTeamSendResult } from "../../extensions/coordination/tool-renderer.ts";
import { TEAM_TOOL_RESULT_SCHEMA, type SendToolResult } from "../../src/coordination/tool-results.ts";

const theme = { fg: (_color: string, text: string) => text, bold: (text: string) => text };
const args = { type: "status", subject: "Implementation gate released", recipients: ["lead-id"], body: "Reviewed the iPad phase.\nImplementation may continue.\nKeep existing coverage.\nFinal message line.", references: ["docs/plan.md"] };
function details(): SendToolResult {
    return {
        schema: TEAM_TOOL_RESULT_SCHEMA, operation: "send", acceptance: "stored", idempotencyKey: "send-key", conditions: [], guidance: "Not a wakeup receipt.",
        message: {
            id: "message-id", roomId: "room-id", threadId: "thread-id", sequence: 3, type: "status", subject: args.subject,
            threadState: "open", replyTo: "assignment-id", actionable: false, author: { id: "worker-id", name: "worker", role: "worker", kind: "peer" }, createdAt: 123,
            deliveries: [{ recipient: { id: "lead-id", name: "lead" }, presence: "connected", wake: { eligible: false, reason: "informational" }, pauseReason: "", state: "pending", obligation: "none", acknowledged: false, error: null, conditions: [] }],
        },
    };
}
function result(value = details()) { return { content: [{ type: "text", text: JSON.stringify(value) }], details: value }; }
function text(component: { render(width: number): string[] }, width = 120) { return component.render(width).map(line => stripVTControlCharacters(line).trimEnd()).join("\n"); }

describe("team_send tool rendering", () => {
    it("replaces raw call arguments with a readable type and subject", () => {
        const output = text(renderTeamSendCall(args, theme, { expanded: false }));
        expect(output).toBe("Team send · status\nImplementation gate released");
        expect(output).not.toMatch(/roomId|idempotencyKey/);
        expect(text(renderTeamSendCall({ type: "handoff", actionable: true }, theme, { expanded: false }))).toContain("handoff · actionable");
        expect(text(renderTeamSendCall({}, theme, { expanded: false }))).toBe("Team send");
    });

    it("shows names, three body lines, and accurate storage/wake status while collapsed", () => {
        const output = text(renderTeamSendResult(result(), { expanded: false }, theme, { args }));
        expect(output).toContain("To: lead\nReviewed the iPad phase.\nImplementation may continue.\nKeep existing coverage.\n… expand for full message");
        expect(output).not.toContain("Final message line.");
        expect(output).toContain("Stored · not a delivery or wakeup receipt");
        expect(output).toContain("lead: pending · wake ineligible (informational)");
        expect(output).not.toMatch(/schema|send-key|lead-id|thread-id/);
    });

    it("bounds prose by wrapped lines, not just newline count, and expands the complete body", () => {
        const body = "A long message with no newlines. ".repeat(80) + "THE END";
        const context = { args: { ...args, body } };
        const collapsed = text(renderTeamSendResult(result(), { expanded: false }, theme, context), 40);
        expect(collapsed).not.toContain("THE END");
        expect(collapsed.split("\n")).toHaveLength(7); // recipients + 3 body lines + hint + storage + delivery
        const expanded = text(renderTeamSendResult(result(), { expanded: true }, theme, context), 40);
        expect(expanded).toContain("THE END");
        expect(expanded).not.toContain("expand for full message");
    });

    it("renders full message, references, IDs, and delivery diagnostics on a fresh replay without mutating results", () => {
        const value = result();
        const before = JSON.stringify(value);
        const output = text(renderTeamSendResult(value, { expanded: true }, theme, { args }));
        expect(output).toContain(args.body);
        expect(output).toContain("References:\ndocs/plan.md");
        expect(output).toContain("Message: message-id · sequence 3");
        expect(output).toContain("Room: room-id");
        expect(output).toContain("Thread: thread-id · reply to: assignment-id");
        expect(output).toContain("ID: lead-id · connected · obligation: none · acknowledged: false");
        expect(JSON.stringify(value)).toBe(before);
        expect(value.details.message).not.toHaveProperty("body");
    });

    it("shows every recipient's wake policy and coexisting blockers, including error/pause detail when expanded", () => {
        const value = details();
        value.message.deliveries.push({ ...value.message.deliveries[0], recipient: { id: "reviewer-id", name: "reviewer" }, state: "uncertain", presence: "disconnected", wake: { eligible: true, reason: "request" }, conditions: ["paused", "budget_blocked", "uncertain", "waiting_offline"], pauseReason: "Review required", error: "Recording unproven" });
        const collapsed = text(renderTeamSendResult(result(value), { expanded: false }, theme, { args }), 240);
        expect(collapsed).toContain("To: lead, reviewer");
        expect(collapsed).toContain("reviewer: uncertain · wake eligible (request) · paused, budget_blocked, uncertain, waiting_offline");
        const expanded = text(renderTeamSendResult(result(value), { expanded: true }, theme, { args }));
        expect(expanded).toContain("Pause: Review required");
        expect(expanded).toContain("Error: Recording unproven");
    });

    it.each([false, true])("keeps failures visible and never claims storage on errors (expanded=%s)", expanded => {
        const output = text(renderTeamSendResult({ content: [{ type: "text", text: "Disconnected; acceptance unknown" }] }, { expanded }, theme, { args, isError: true }));
        expect(output).toContain("Disconnected; acceptance unknown");
        expect(output).not.toContain("Stored");
        if (expanded) expect(output).toContain(args.body);
        // Even stale success-shaped details cannot override Pi's error flag.
        expect(text(renderTeamSendResult(result(), { expanded }, theme, { args, isError: true }))).not.toContain("Stored");
    });

    it("does not confirm storage for partial or unavailable results", () => {
        expect(text(renderTeamSendResult(result(), { expanded: false, isPartial: true }, theme, { args }))).not.toContain("Stored");
        expect(text(renderTeamSendResult({ content: [] }, { expanded: false }, theme, { args: {} }))).toContain("storage not confirmed");
    });

    it.each([undefined, null, "invalid", { type: 123, subject: 123, body: {}, recipients: "lead", references: true }, { recipients: [123, null, "lead-id"], references: [false, "plan.md"] }])("tolerates malformed or incomplete arguments on rejected calls: %j", input => {
        for (const expanded of [false, true]) {
            expect(() => text(renderTeamSendCall(input, theme, { expanded }))).not.toThrow();
            const output = text(renderTeamSendResult({ content: [{ type: "text", text: "Invalid arguments" }] }, { expanded }, theme, { args: input, isError: true }));
            expect(output).toContain("Invalid arguments");
            expect(output).not.toContain("Stored");
        }
    });

    it("does not add an overflow hint for short bodies", () => {
        const output = text(renderTeamSendResult(result(), { expanded: false }, theme, { args: { ...args, body: "Done." } }));
        expect(output).toContain("Done.");
        expect(output).not.toContain("expand for full message");
    });

    it.each([false, true])("fits narrow widths with Unicode, theme styling, and control characters (expanded=%s)", expanded => {
        const styled = { fg: (_color: string, text: string) => `\x1b[32m${text}\x1b[0m`, bold: (text: string) => `\x1b[1m${text}\x1b[22m` };
        const unicodeArgs = { ...args, subject: "Review 🧪 漢字\r\nsubject\x1b[2J", body: "🧪 漢字 é\ttext\r\nNext\x1b[2J line\n".repeat(5) };
        const components = [renderTeamSendCall(unicodeArgs, styled, { expanded }), renderTeamSendResult(result(), { expanded }, styled, { args: unicodeArgs })];
        for (const component of components) {
            for (const width of [0, 1, 2, 3, 12, 40, 80]) {
                for (const line of component.render(width)) {
                    expect(visibleWidth(line)).toBeLessThanOrEqual(width);
                    expect(line).not.toContain("\x1b[2J");
                    expect(line).not.toContain("\r");
                }
            }
            component.invalidate();
            expect(component.render(80).length).toBeGreaterThan(0);
        }
    });
});
