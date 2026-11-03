import type { ExtensionAPI, ExtensionContext, ThemeColor } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { totalSessionUsage } from "../../src/shared/usage-accounting.ts";
import {
    AUTOCOMPACT_STATUS_EVENT, AUTOCOMPACT_STATUS_REQUEST, AUTOCOMPACT_SYMBOL,
    autoCompactIndicatorColor, isAutoCompactStatus, type AutoCompactStatus,
} from "../../src/shared/autocompact-status.ts";
import {
    clearContextUsageDisplayState,
    createContextUsageDisplayState,
    getContextUsageDisplay,
    recordAssistantContextUsage,
} from "../../src/shared/context-usage-display.ts";

import { FAST_STATUS_EVENT, FAST_STATUS_REQUEST, fastIndicatorFor, isFastStatus, type FastStatus } from "../../src/shared/fast-status.ts";

import { SAFETY_STATUS_EVENT, SAFETY_STATUS_REQUEST, isSafetyStatus, type SafetyStatus } from "../../src/shared/safety-status.ts";

type FooterStyle = "dracula" | "minimal" | "off";

type ContextTrace = {
    event: string;
    tokens: number | null;
    percent: number | null;
    branchEntries: number;
};

const maxContextTraces = 100;

function formatCount(value: number): string {
    if (value < 1_000) return `${value}`;
    if (value < 1_000_000) return `${(value / 1_000).toFixed(1)}k`;
    return `${(value / 1_000_000).toFixed(1)}m`;
}

function formatCurrency(value: number): string {
    if (value === 0) return "$0";
    if (value < 0.01) return `<$0.01`;
    return `$${value.toFixed(2)}`;
}

function thinkingColor(level: string): ThemeColor {
    switch (level) {
    case "off": return "thinkingOff";
    case "minimal": return "thinkingMinimal";
    case "low": return "thinkingLow";
    case "medium": return "thinkingMedium";
    case "high": return "thinkingHigh";
    case "xhigh": return "thinkingXhigh";
    default: return "dim";
    }
}

export default function (pi: ExtensionAPI) {
    let style: FooterStyle = "dracula";
    let previewVisible = false;
    let contextTracing = false;
    let contextTraces: ContextTrace[] = [];
    let lastContextTraceKey: string | undefined;
    const contextUsageDisplay = createContextUsageDisplayState();

    const traceContextUsage = (event: string, ctx: ExtensionContext) => {
        if (!contextTracing) return;

        const usage = ctx.getContextUsage();
        const trace: ContextTrace = {
            event,
            tokens: usage?.tokens ?? null,
            percent: usage?.percent ?? null,
            branchEntries: ctx.sessionManager.getBranch().length,
        };
        const traceKey = `${trace.event}:${trace.tokens}:${trace.percent}:${trace.branchEntries}`;
        if (traceKey === lastContextTraceKey) return;

        lastContextTraceKey = traceKey;
        contextTraces.push(trace);
        if (contextTraces.length > maxContextTraces) contextTraces.shift();
    };

    const formatContextTraces = () => {
        if (!contextTraces.length) return "No context samples recorded.";
        return [
            "Context trace",
            "",
            ...contextTraces.map((trace) =>
                `${trace.event.padEnd(20)} tokens=${trace.tokens ?? "unknown"}  percent=${trace.percent === null ? "unknown" : `${trace.percent.toFixed(1)}%`}  entries=${trace.branchEntries}`,
            ),
        ].join("\n");
    };

    const installFooter = (ctx: ExtensionContext) => {
        if (style === "off") {
            ctx.ui.setFooter(undefined);
            return;
        }

        ctx.ui.setFooter((tui, theme, footerData) => {
            const unsubscribe = footerData.onBranchChange(() => tui.requestRender());
            const sessionId = ctx.sessionManager.getSessionId();
            let autoCompactStatus: AutoCompactStatus | undefined;
            const unsubscribeAutoCompact = pi.events.on(AUTOCOMPACT_STATUS_EVENT, (status) => {
                if (!isAutoCompactStatus(status) || status.sessionId !== sessionId) return;
                autoCompactStatus = status;
                tui.requestRender();
            });
            pi.events.emit(AUTOCOMPACT_STATUS_REQUEST, sessionId);
            let fastStatus: FastStatus | undefined;
            const unsubscribeFast = pi.events.on(FAST_STATUS_EVENT, status => {
                if (!isFastStatus(status) || status.sessionId !== sessionId) return;
                fastStatus = status;
                tui.requestRender();
            });
            pi.events.emit(FAST_STATUS_REQUEST, sessionId);
            let safetyStatus: SafetyStatus | undefined;
            const unsubscribeSafety = pi.events.on(SAFETY_STATUS_EVENT, status => {
                if (!isSafetyStatus(status) || status.sessionId !== sessionId) return;
                safetyStatus = status;
                tui.requestRender();
            });
            pi.events.emit(SAFETY_STATUS_REQUEST, sessionId);

            return {
                dispose() {
                    unsubscribe();
                    unsubscribeAutoCompact();
                    unsubscribeFast();
                    unsubscribeSafety();
                },
                invalidate() {},
                render(width: number): string[] {
                    // Billing includes abandoned branches and summary/tool usage, not just active context.
                    const totals = totalSessionUsage(ctx.sessionManager.getEntries());
                    const { input, output, totalCost: cost } = totals;

                    const branch = footerData.getGitBranch();
                    const statuses = [...footerData.getExtensionStatuses().values()].filter(Boolean);
                    const model = ctx.model?.id ?? "no-model";
                    const safetyText = safetyStatus
                        ? theme.fg(safetyStatus.promptsEnabled ? "success" : "warning", safetyStatus.promptsEnabled ? "🔒" : "🔓") + " "
                        : "";
                    const thinkingLevel = ctx.model?.reasoning ? pi.getThinkingLevel() : undefined;
                    const thinkingText = thinkingLevel
                        ? theme.fg(thinkingColor(thinkingLevel), thinkingLevel)
                        : undefined;
                    const fastLabel = fastIndicatorFor(fastStatus, ctx.model);
                    const fastText = fastLabel ? theme.fg("dim", " ") + theme.fg("accent", fastLabel) : "";
                    const inputText = formatCount(input);
                    const outputText = formatCount(output);
                    const totalText = formatCount(totals.totalTokens);
                    const costText = formatCurrency(cost);
                    const liveContextUsage = ctx.getContextUsage();
                    const contextUsage = getContextUsageDisplay(contextUsageDisplay, {
                        tokens: liveContextUsage?.tokens ?? null,
                        percent: liveContextUsage?.percent ?? null,
                    });
                    const contextPercent = contextUsage.percent;
                    const contextWidth = 20;
                    const contextRatio = contextPercent === null || contextPercent === undefined
                        ? 0
                        : Math.max(0, Math.min(1, contextPercent / 100));
                    const contextFill = Math.round(contextRatio * contextWidth);
                    const contextColor = contextPercent === null || contextPercent === undefined
                        ? "dim"
                        : contextPercent >= 70
                            ? "error"
                            : contextPercent >= 55
                                ? "bashMode"
                                : contextPercent >= 40
                                    ? "warning"
                                    : "success";
                    const contextPercentText = contextPercent === null || contextPercent === undefined
                        ? "--%"
                        : `${contextUsage.estimated ? "~" : ""}${Math.round(contextPercent)}%`;
                    const contextFilled = "█".repeat(contextFill);
                    const contextEmpty = "░".repeat(contextWidth - contextFill);
                    // Use live tokens, not the bar's retained estimate: after compaction
                    // unknown usage must not keep an obsolete warning color.
                    const autoCompactSymbol = autoCompactStatus
                        ? theme.fg("dim", " ") + theme.fg(autoCompactIndicatorColor(
                            autoCompactStatus, liveContextUsage?.tokens,
                            liveContextUsage?.contextWindow ?? ctx.model?.contextWindow,
                        ), AUTOCOMPACT_SYMBOL)
                        : "";
                    const context =
                        theme.fg(contextColor, contextPercentText) +
                        theme.fg("dim", " ") +
                        theme.fg(contextColor, contextFilled) +
                        theme.fg("dim", contextEmpty) + autoCompactSymbol;

                    if (style === "minimal") {
                        const left =
                            theme.fg("accent", "π") +
                            theme.fg("dim", " ") + safetyText + theme.fg("dim", model) +
                            (thinkingText ? theme.fg("dim", " · ") + thinkingText : "") + fastText;
                        const right = branch ? theme.fg("muted", branch) : "";
                        const tokenUsage =
                            theme.fg("muted", "↑ ") +
                            theme.fg("text", inputText) +
                            theme.fg("dim", " · ") +
                            theme.fg("muted", "↓ ") +
                            theme.fg("text", outputText) +
                            theme.fg("dim", " · ") +
                            theme.fg("muted", "Σ ") +
                            theme.fg("text", totalText) +
                            theme.fg("dim", " · ") +
                            theme.fg("warning", costText);
                        const pad = " ".repeat(Math.max(1, width - visibleWidth(left) - visibleWidth(right)));
                        const usagePad =
                            " ".repeat(Math.max(1, width - visibleWidth(tokenUsage) - visibleWidth(context)));
                        return [
                            truncateToWidth(left + pad + right, width),
                            truncateToWidth(tokenUsage + usagePad + context, width),
                        ];
                    }

                    const modelPart =
                        safetyText + theme.fg("text", model) +
                        (thinkingText ? theme.fg("dim", " ") + thinkingText : "") + fastText;
                    const leftParts = [
                        theme.fg("accent", theme.bold("π")),
                        modelPart,
                        branch ? theme.fg("muted", ` ${branch}`) : undefined,
                    ].filter((part): part is string => Boolean(part));

                    const statusText = statuses.length > 0 ? statuses.join(theme.fg("dim", " · ")) : "ready";
                    const left = leftParts.join(theme.fg("dim", " · "));
                    const right = theme.fg("muted", statusText);
                    const tokenUsage =
                        theme.fg("muted", "↑ ") +
                        theme.fg("text", inputText) +
                        theme.fg("dim", " │ ") +
                        theme.fg("muted", "↓ ") +
                        theme.fg("text", outputText) +
                        theme.fg("dim", " │ ") +
                        theme.fg("muted", "Σ ") +
                        theme.fg("text", totalText) +
                        theme.fg("dim", " │ ") +
                        theme.fg("warning", costText);
                    const pad = " ".repeat(Math.max(1, width - visibleWidth(left) - visibleWidth(right)));
                    const usagePad =
                        " ".repeat(Math.max(1, width - visibleWidth(tokenUsage) - visibleWidth(context)));

                    return [
                        truncateToWidth(left + pad + right, width),
                        truncateToWidth(tokenUsage + usagePad + context, width),
                    ];
                },
            };
        });
    };

    pi.on("session_start", async (_event, ctx) => {
        clearContextUsageDisplayState(contextUsageDisplay);
        installFooter(ctx);
        ctx.ui.setTitle("π · Dracula Pro");
    });

    pi.on("session_compact", async (_event, ctx) => {
        clearContextUsageDisplayState(contextUsageDisplay);
        traceContextUsage("session_compact", ctx);
    });
    pi.on("model_select", async (_event, ctx) => {
        clearContextUsageDisplayState(contextUsageDisplay);
        traceContextUsage("model_select", ctx);
    });
    pi.on("agent_start", async (_event, ctx) => traceContextUsage("agent_start", ctx));
    pi.on("message_start", async (event, ctx) => traceContextUsage(`message_start:${event.message.role}`, ctx));
    pi.on("message_end", async (event, ctx) => {
        if (event.message.role === "assistant") {
            const usage = ctx.getContextUsage();
            recordAssistantContextUsage(contextUsageDisplay, event.message, {
                tokens: usage?.tokens ?? null,
                percent: usage?.percent ?? null,
            });
        }
        traceContextUsage(`message_end:${event.message.role}`, ctx);
    });
    pi.on("tool_execution_start", async (event, ctx) => traceContextUsage(`tool_execution_start:${event.toolName}`, ctx));
    pi.on("tool_execution_end", async (event, ctx) => traceContextUsage(`tool_execution_end:${event.toolName}`, ctx));
    pi.on("agent_settled", async (_event, ctx) => traceContextUsage("agent_settled", ctx));

    pi.registerCommand("statusline", {
        description: "Cycle Dracula status line style, or trace context usage with /statusline debug",
        handler: async (args, ctx) => {
            if (args.trim() === "debug") {
                contextTracing = !contextTracing;
                if (contextTracing) {
                    contextTraces = [];
                    lastContextTraceKey = undefined;
                    traceContextUsage("trace-enabled", ctx);
                    ctx.ui.notify("Context tracing enabled. Run the suspected turn, then use /statusline debug again to view the trace.", "info");
                } else {
                    ctx.ui.notify(formatContextTraces(), "info");
                }
                return;
            }

            style = style === "dracula" ? "minimal" : style === "minimal" ? "off" : "dracula";
            installFooter(ctx);
            ctx.ui.notify(`Status line: ${style}`, "info");
        },
    });

    pi.registerCommand("statusline-colors", {
        description: "Toggle Dracula status line context indicator color examples",
        handler: async (_args, ctx) => {
            previewVisible = !previewVisible;

            if (!previewVisible) {
                ctx.ui.setWidget("dracula-status-line-preview", undefined);
                ctx.ui.notify("Status line color preview hidden", "info");
                return;
            }

            const theme = ctx.ui.theme;
            const example = (label: string, color: ThemeColor, percent: string, bar: string) =>
                theme.fg("dim", label.padEnd(9)) +
                theme.fg(color, percent.padStart(4)) +
                theme.fg("dim", " ") +
                theme.fg(color, bar.replace(/░/g, "")) +
                theme.fg("dim", "░".repeat((bar.match(/░/g) ?? []).length));

            ctx.ui.setWidget("dracula-status-line-preview", [
                theme.fg("accent", theme.bold("Context indicator colors")),
                example("unknown", "dim", "--%", "░░░░░░░░░░░░"),
                example("low", "success", "25%", "███░░░░░░░░░"),
                example("medium", "warning", "45%", "█████▍░░░░░░"),
                example("warm", "bashMode", "60%", "███████▏░░░░"),
                example("limit", "error", "70%", "████████▍░░░"),
                example("high", "error", "90%", "██████████▊░"),
            ]);
            ctx.ui.notify("Status line color preview shown", "info");
        },
    });
}
