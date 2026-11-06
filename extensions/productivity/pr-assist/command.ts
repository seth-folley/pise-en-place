import { randomUUID } from "node:crypto";
import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { diagnostic, parsePrUrl, preparePrAssist } from "./prepare.ts";
import { assertPrAssistSkill, prAssistPrompt } from "./prompt.ts";

const help = `/pr — display the current branch's PR without starting an agent turn.
/pr assist <https://github.com/OWNER/REPO/pull/NUMBER> — prepare read-only evidence, then start human-led orientation in this idle TUI/session/cwd.
/pr --help | /pr assist --help
Assist requires one explicit GitHub.com URL, authenticated gh, and the available/enabled pr-assist skill. No extra arguments or launch flag. Follow up normally to guide the scope. It never fetches, checks out, creates a worktree, runs tests, or mutates a PR. Evidence may be remote-only/partial and is retained in normal session history; there is no new cache or report.`;

export function prArgumentCompletions(prefix: string) {
	const options = ["assist", "--help", "assist --help"].filter(value => value.startsWith(prefix));
	return options.length ? options.map(value => ({ value, label: value })) : null;
}

/** Owns preparation/handoff only; the normal agent turn has no automatic retry machinery. */
export function createPrAssistHandler(pi: ExtensionAPI, dependencies: {
	prepare?: typeof preparePrAssist;
	checkSkill?: typeof assertPrAssistSkill;
} = {}) {
	type Request = { controller: AbortController; generation: number; sessionId: string; leaf: string | null; expired?: boolean };
	let generation = 0, live = true, active: Request | undefined;
	const dispatches = new Map<string, Request>();
	function requestId(text: string): string | undefined {
		const end = text.indexOf("</skill>\n\n");
		const raw = text.startsWith("/skill:pr-assist ") ? text.slice("/skill:pr-assist ".length)
			: end >= 0 && text.startsWith('<skill name="pr-assist" ') ? text.slice(end + "</skill>\n\n".length) : "";
		return raw.match(/^<!-- pise-pr-assist:([a-f\d-]{36}) -->\n/)?.[1];
	}
	function owns(request: Request | undefined, ctx: ExtensionContext): boolean {
		return !!request && live && request.generation === generation && !request.controller.signal.aborted &&
			ctx.sessionManager.getSessionId() === request.sessionId && ctx.sessionManager.getLeafId() === request.leaf;
	}
	function invalidate() {
		generation++;
		active?.controller.abort();
		for (const request of dispatches.values()) request.controller.abort();
		active = undefined;
	}
	pi.on("session_shutdown", () => { live = false; invalidate(); });
	pi.on("session_start", () => { live = true; invalidate(); });
	// Tree navigation doesn't replace the runtime, but does change the evidence's session origin.
	pi.on("session_before_tree", (_event, ctx) => {
		if (active) ctx.ui.notify("PR assistance preparation cancelled by tree navigation.", "info");
		invalidate();
	});
	// Earlier input hooks (notably read-ledger) can await I/O after sendUserMessage.
	// Keep ownership in the generated request, not in unrelated native CLI input.
	pi.on("input", (event, ctx) => {
		const id = requestId(event.text);
		if (event.source !== "extension" || !id) return;
		if (!owns(dispatches.get(id), ctx) || !ctx.isIdle() || ctx.hasPendingMessages()) return { action: "handled" };
	});
	pi.on("before_agent_start", (event, ctx) => {
		if (event.messageType !== "user") return;
		const id = requestId(event.prompt);
		if (!id) return;
		const request = dispatches.get(id); dispatches.delete(id);
		// Also catches replacement during native authentication preflight, after input hooks.
		if (!owns(request, ctx) || !event.prompt.startsWith('<skill name="pr-assist" ')) {
			ctx.ui.notify("PR assistance request cancelled: its session changed or skill expansion was unavailable. Retry explicitly.", "error");
			ctx.abort();
		}
	});
	const checkSkill = dependencies.checkSkill ?? assertPrAssistSkill;
	return async (args: string, ctx: ExtensionCommandContext): Promise<boolean> => {
		const tokens = args.trim().split(/\s+/);
		if (tokens[0] === "--help" && tokens.length === 1 || tokens[0] === "assist" && tokens[1] === "--help" && tokens.length === 2) {
			pi.sendMessage({ customType: "pr", content: help, display: true }); return true;
		}
		if (tokens[0] !== "assist") return false; // Preserve legacy lookup for other unknown arguments.
		if (ctx.mode !== "tui") throw new Error("/pr assist is TUI-only; no PR evidence was collected or orientation requested.");
		let request: Request | undefined, deadline: ReturnType<typeof setTimeout> | undefined;
		const current = () => live && active === request && request?.generation === generation && !request.controller.signal.aborted;
		function ready() {
			if (request?.expired) throw new Error("PR assistance preparation exceeded its overall deadline.");
			if (!current()) return false; // Do not touch stale ctx objects after replacement/reload.
			if (ctx.sessionManager.getSessionId() !== request!.sessionId || ctx.sessionManager.getLeafId() !== request!.leaf) throw new Error("Session context changed during PR preparation; retry.");
			if (!ctx.isIdle() || ctx.hasPendingMessages()) throw new Error("PR assistance requires an idle agent with no pending user messages; retry when idle.");
			return true;
		}
		try {
			if (tokens.length !== 2 || tokens[1] === "--help") throw new Error("Usage: /pr assist <https://github.com/OWNER/REPO/pull/NUMBER> (exactly one URL).");
			const target = parsePrUrl(tokens[1]);
			if (!live || active || !ctx.isIdle() || ctx.hasPendingMessages()) throw new Error("PR assistance requires an idle agent, no pending messages, and no existing preparation.");
			generation++;
			for (const previous of dispatches.values()) previous.controller.abort();
			dispatches.clear();
			request = { controller: new AbortController(), generation, sessionId: ctx.sessionManager.getSessionId(), leaf: ctx.sessionManager.getLeafId() };
			active = request;
			const preparing = request;
			deadline = setTimeout(() => { preparing.expired = true; preparing.controller.abort(); }, 45_000);
			await checkSkill(pi, ctx, request.controller.signal);
			if (!ready()) return true;
			ctx.ui.notify("Preparing read-only PR assistance evidence…", "info");
			const prepared = await (dependencies.prepare ?? preparePrAssist)(ctx.cwd, target, request.controller.signal);
			if (!ready()) return true;
			await checkSkill(pi, ctx, request.controller.signal); // Skill/policy may have changed while subprocesses were running.
			if (!ready()) return true;
			const id = randomUUID();
			const prompt = prAssistPrompt(prepared).replace("/skill:pr-assist ", `/skill:pr-assist <!-- pise-pr-assist:${id} -->\n`);
			dispatches.set(id, request);
			ctx.ui.notify("Requesting PR orientation in this session…", "info");
			// Returns void; asynchronous send failures are reported by Pi's extension error channel.
			pi.sendUserMessage(prompt, { expandPromptTemplates: true });
		} catch (error) {
			if (!request || live && active === request && request.generation === generation) {
				ctx.ui.notify(request?.expired ? "PR assistance preparation exceeded its overall deadline." : diagnostic(error instanceof Error ? error.message : error), "error");
			}
		} finally {
			if (deadline) clearTimeout(deadline);
			if (request && active === request) active = undefined;
		}
		return true;
	};
}
