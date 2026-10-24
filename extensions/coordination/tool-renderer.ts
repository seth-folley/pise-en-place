import type { Theme } from "@earendil-works/pi-coding-agent";
import { Text, truncateToWidth, type Component } from "@earendil-works/pi-tui";
import { safeText } from "../../src/coordination/protocol.ts";
import { TEAM_TOOL_RESULT_SCHEMA, type SendToolResult, type TeamToolOutput } from "../../src/coordination/tool-results.ts";

type RenderTheme = Pick<Theme, "fg" | "bold">;
type SendArgs = { type?: string; subject?: string; body?: string; recipients?: string[]; references?: string[]; actionable?: boolean };
type RenderResult = { content: Array<{ type: string; text?: string }>; details?: unknown };
const PREVIEW_LINES = 3;

// Renderers also see streaming and validation-rejected calls, not only valid args.
function sendArgs(value: unknown): SendArgs {
    const args = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
    return {
        type: typeof args.type === "string" ? args.type : undefined,
        subject: typeof args.subject === "string" ? args.subject : undefined,
        body: typeof args.body === "string" ? args.body : undefined,
        recipients: strings(args.recipients),
        references: strings(args.references),
        actionable: args.actionable === true,
    };
}
function displayText(text: string): string { return safeText(text).replace(/\r\n?/g, "\n"); }
function inline(text: string): string { return displayText(text).replace(/\s+/g, " ").trim(); }
function component(render: (width: number) => string[]): Component {
    return { invalidate() {}, render: (width) => width <= 0 ? [] : render(width).map(line => truncateToWidth(line, width)) };
}
function textLines(text: string, width: number, expanded: boolean): string[] {
    return expanded ? new Text(text, 0, 0).render(width) : [truncateToWidth(text, width)];
}

export function renderTeamSendCall(input: unknown, theme: RenderTheme, context: { expanded: boolean }): Component {
    const args = sendArgs(input);
    return component(width => {
        const title = theme.fg("toolTitle", theme.bold("Team send"));
        const kind = args.type ? ` · ${inline(args.type)}${args.actionable ? " · actionable" : ""}` : "";
        const lines = [truncateToWidth(title + theme.fg("muted", kind), width)];
        if (args.subject) lines.push(...textLines(theme.fg("accent", context.expanded ? displayText(args.subject) : inline(args.subject)), width, context.expanded));
        return lines;
    });
}

export function renderTeamSendResult(
    result: RenderResult,
    options: { expanded: boolean; isPartial?: boolean },
    theme: RenderTheme,
    context: { args: unknown; isError?: boolean },
): Component {
    const args = sendArgs(context.args);
    const details = result.details as TeamToolOutput | undefined;
    const sent: SendToolResult | undefined = !context.isError && !options.isPartial && details?.schema === TEAM_TOOL_RESULT_SCHEMA && details.operation === "send" && "message" in details
        ? details : undefined;
    // Send results intentionally omit the body. Use the existing call arguments,
    // including on session replay, rather than changing the model-facing envelope.
    const body = new Text(displayText(args.body ?? ""), 0, 0);
    return component(width => {
        const names = sent ? sent.message.deliveries.map(d => d.recipient.name) : args.recipients ?? [];
        const lines = textLines(theme.fg("muted", `To: ${names.map(inline).join(", ") || "(unavailable)"}`), width, options.expanded);
        const bodyLines = body.render(width);
        lines.push(...(options.expanded ? bodyLines : bodyLines.slice(0, PREVIEW_LINES)).map(line => theme.fg("toolOutput", line)));
        if (!options.expanded && bodyLines.length > PREVIEW_LINES) lines.push(theme.fg("dim", "… expand for full message"));

        if (sent) {
            lines.push(theme.fg("success", "Stored") + theme.fg("muted", " · not a delivery or wakeup receipt"));
            for (const delivery of sent.message.deliveries) {
                const wake = `wake ${delivery.wake.eligible ? "eligible" : "ineligible"} (${delivery.wake.reason})`;
                const conditions = delivery.conditions.length ? ` · ${delivery.conditions.join(", ")}` : "";
                const label = `${inline(delivery.recipient.name)}: ${delivery.state} · ${wake}${conditions}`;
                const color = delivery.conditions.length || delivery.error ? "warning" : "muted";
                lines.push(...textLines(theme.fg(color, label), width, options.expanded));
                if (options.expanded) {
                    lines.push(...new Text(theme.fg("muted", `  ID: ${delivery.recipient.id} · ${delivery.presence} · obligation: ${delivery.obligation} · acknowledged: ${delivery.acknowledged}`), 0, 0).render(width));
                    if (delivery.pauseReason) lines.push(...new Text(theme.fg("warning", `  Pause: ${displayText(delivery.pauseReason)}`), 0, 0).render(width));
                    if (delivery.error) lines.push(...new Text(theme.fg("error", `  Error: ${displayText(delivery.error)}`), 0, 0).render(width));
                }
            }
            if (options.expanded) {
                const message = sent.message;
                const metadata = [
                    `Message: ${message.id} · sequence ${message.sequence}`,
                    `Room: ${message.roomId}`,
                    `Thread: ${message.threadId}${message.replyTo ? ` · reply to: ${message.replyTo}` : ""}`,
                ];
                lines.push(...new Text(theme.fg("dim", metadata.join("\n")), 0, 0).render(width));
            }
        } else {
            // Never turn a thrown error, unknown acceptance, or partial result into
            // a successful-looking send. Keep the actual diagnostic visible.
            const text = result.content.filter(item => item.type === "text").map(item => item.text ?? "").join("\n");
            lines.push(...new Text(theme.fg(context.isError ? "error" : "muted", displayText(text || "Send result unavailable; storage not confirmed.")), 0, 0).render(width));
        }
        if (options.expanded && args.references?.length) {
            lines.push(...new Text(theme.fg("muted", `References:\n${args.references.map(displayText).join("\n")}`), 0, 0).render(width));
        }
        return lines;
    });
}
