import type { MessageRenderer, MessageRenderOptions } from "@earendil-works/pi-coding-agent";
import { Text, truncateToWidth } from "@earendil-works/pi-tui";
import { PEER_BATCH_TYPE, type PeerPreview } from "../../src/coordination/delivery.ts";
import { MESSAGE_TYPES, safeText } from "../../src/coordination/protocol.ts";

const MAX_PREVIEW_ROWS = 4;
type InboxRenderOptions = MessageRenderOptions & {
    // Pi 1.2 lacks injected key hints; newer hosts supply the configured binding.
    keyHint?: (key: "app.tools.expand", description: string) => string;
};
function record(value: unknown): Record<string, unknown> | undefined {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
function preview(value: unknown): PeerPreview | undefined {
    const row = record(record(value)?.preview);
    if (!row) return undefined;
    const type = MESSAGE_TYPES.find(type => type === row.type);
    if (!type || typeof row.from !== "string" || typeof row.to !== "string" || typeof row.subject !== "string" ||
        (row.authorKind !== "peer" && row.authorKind !== "human") || typeof row.actionable !== "boolean") return undefined;
    return { from: row.from, to: row.to, subject: row.subject, type, authorKind: row.authorKind, actionable: row.actionable };
}
function inline(value: string): string { return safeText(value).replace(/\s+/g, " ").trim(); }
function route(row: PeerPreview): string {
    return `${inline(row.from)}${row.authorKind === "human" ? " (human)" : ""} → ${inline(row.to)}`;
}
function kind(row: PeerPreview): string { return `${row.type}${row.actionable ? " (actionable)" : ""}`; }

/** Presentation only: the complete content and receipt markers are never rewritten. */
export const renderTeamInboxMessage: MessageRenderer = (message, renderOptions, theme) => {
    const options = renderOptions as InboxRenderOptions;
    if (options.expanded) {
        const content = typeof message.content === "string" ? message.content : Array.isArray(message.content)
            ? message.content.filter(block => block?.type === "text").map(block => block.type === "text" ? block.text : "").join("\n") : "Message content unavailable.";
        return new Text(theme.fg("customMessageText", safeText(content)), 0, 0);
    }

    const details = record(message.details);
    const entries: unknown[] = message.customType === PEER_BATCH_TYPE
        ? Array.isArray(details?.messages) ? details.messages : []
        : [message.details];
    const previews = entries.slice(0, MAX_PREVIEW_ROWS).map(preview);
    const single = entries.length === 1 ? previews[0] : undefined;
    const title = single ? `Team inbox · ${kind(single)} · ${route(single)}`
        : `Team inbox${entries.length ? ` · ${entries.length} message${entries.length === 1 ? "" : "s"}` : ""}`;
    const lines = [theme.fg("accent", theme.bold(title))];
    if (single) lines.push(theme.fg("customMessageText", `  ${inline(single.subject) || "Untitled message"}`));
    else if (previews.length) {
        previews.forEach((row, index) => lines.push(theme.fg("customMessageText", row
            ? `  ${route(row)} · ${kind(row)} · ${inline(row.subject) || "Untitled message"}`
            : `  Message ${index + 1} · preview unavailable`)));
    } else lines.push(theme.fg("muted", "  Preview unavailable; expand for the original message."));
    if (entries.length > MAX_PREVIEW_ROWS) lines.push(theme.fg("muted", `  … ${entries.length - MAX_PREVIEW_ROWS} more messages`));
    const allPeer = entries.length > 0 && entries.length <= MAX_PREVIEW_ROWS && previews.every(row => row?.authorKind === "peer");
    const authority = allPeer ? "Peer input—not user authorization" : "Coordination input—not user authorization";
    const hint = options.keyHint?.("app.tools.expand", "to expand") ?? "Ctrl+O to expand";
    lines.push(theme.fg("dim", `  ${authority} · ${hint}`));
    return { invalidate() {}, render: width => width <= 0 ? [] : lines.map(line => truncateToWidth(line, width)) };
};
