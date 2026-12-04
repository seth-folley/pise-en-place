import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";
import { StringEnum } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import { appendComment, diffRows, MAX_VISIBLE_DIFF_ROWS, readSnapshot, type Snapshot } from "../../../orca/plugins/orca-review/review-format.mts";
import { publishReviewSnapshot, type Worktree } from "../../../orca/plugins/orca-review/worktree-storage.mts";
import { captureReviewScript, openPublishedReview } from "../orca-review.ts";
import { diagnostic, type PreparedPrAssist } from "./prepare.ts";

export const orcaAssistTool = "pr_assist_orca";
export type OrcaDraft = { worktree: Worktree; snapshot: Snapshot };
export const orcaError = (error: unknown) => diagnostic(error instanceof Error ? error.message : error);

export async function captureAssistReview(exec: ExtensionAPI["exec"], cwd: string, prepared: PreparedPrAssist, signal: AbortSignal): Promise<OrcaDraft> {
	if (signal.aborted) throw new Error("Snapshot capture canceled.");
	const { target, pr, local } = prepared;
	const result = await exec("node", [captureReviewScript, "--no-fetch", "--pinned-pr", target.url, pr.base.sha, pr.head.sha], {
		cwd, signal, timeout: 8_000,
	});
	if (signal.aborted) throw new Error("Snapshot capture canceled.");
	if (result.killed) throw new Error("Snapshot capture timed out.");
	if (result.code !== 0) throw new Error(result.stderr.trim() || "Snapshot capture failed. Check that Node 22.18+ and Git are available.");
	let worktree: Worktree, snapshot: Snapshot;
	try {
		const envelope = JSON.parse(result.stdout) as OrcaDraft;
		worktree = envelope.worktree;
		snapshot = readSnapshot(JSON.stringify(envelope.snapshot));
	} catch { throw new Error("Capture did not return a valid Orca Review draft."); }
	const revision = snapshot.revision;
	if (snapshot.scope !== "pr" || revision?.pr !== target.url || revision.base !== pr.base.sha || revision.head !== pr.head.sha ||
		(local.mergeBase !== undefined && revision.mergeBase !== local.mergeBase) || snapshot.comments.length !== 0) {
		throw new Error("Snapshot does not match the prepared PR identity, revisions, or fresh comment state.");
	}
	if (worktree?.version !== 1 || typeof worktree.worktreePath !== "string" || !isAbsolute(worktree.worktreePath) ||
		typeof worktree.gitCommonDir !== "string" || !isAbsolute(worktree.gitCommonDir) || !/^\d+:\d+:-?\d+$/.test(worktree.gitCommonDirId) ||
		(local.repositoryRoot !== undefined && worktree.worktreePath !== local.repositoryRoot)) {
		throw new Error("Snapshot does not match the prepared local Git worktree.");
	}
	return { worktree, snapshot };
}

const requestSchema = Type.Object({
	action: StringEnum(["read", "open"] as const),
	diffId: Type.String({ pattern: "^[a-f0-9]{64}$" }),
	path: Type.Optional(Type.String({ description: "Exact snapshot file path (read only); omit to list files." })),
	offset: Type.Optional(Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: "Page offset from the previous read." })),
	notes: Type.Optional(Type.Array(Type.Object({
		path: Type.String(), side: StringEnum(["old", "new"] as const), line: Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
		body: Type.String({ minLength: 1, maxLength: 500 }),
	}, { additionalProperties: false }), { maxItems: 3, description: "Optional reading notes, in reading order (open only)." })),
}, { additionalProperties: false });
type Note = NonNullable<Static<typeof requestSchema>["notes"]>[number];

type ReviewResult = { snapshotPath?: string; opened: boolean; notes: Note[]; rejected: string[]; error?: string };

function snapshotPage(snapshot: Snapshot, path: string | undefined, offset = 0): string {
	const file = path === undefined ? undefined : snapshot.files.find(file => file.path === path);
	if (path !== undefined && !file) throw new Error("That path is not in the pinned snapshot.");
	const rows = file && diffRows(file.patch);
	const count = rows ? Math.min(rows.length, MAX_VISIBLE_DIFF_ROWS) : snapshot.files.length;
	const page = [];
	let end = Math.min(offset, count), bytes = 0;
	while (end < count && page.length < 80) {
		const { path, oldPath, status } = file ?? snapshot.files[end];
		const row = rows?.[end];
		const record = row ? { ...row, text: row.text.slice(0, 1500), ...(row.text.length > 1500 ? { textTruncated: true } : {}) }
			: { path, oldPath, status };
		bytes += Buffer.byteLength(JSON.stringify(record));
		if (bytes > 24 * 1024 && page.length) break;
		page.push(record); end++;
	}
	return JSON.stringify({ diffId: snapshot.diffId, path, offset, total: count, nextOffset: end < count ? end : null,
		...(rows ? { rows: page, hiddenRows: rows.length - count } : { files: page }) });
}

/** Builds a new document in memory. No read/modify/write of a saved review, even on failure. */
async function publishAssistReview(pi: ExtensionAPI, draft: OrcaDraft, notes: Note[], signal: AbortSignal): Promise<ReviewResult> {
	const result: ReviewResult = { opened: false, notes: [], rejected: [] };
	try {
		signal.throwIfAborted();
		let snapshot = draft.snapshot;
		for (const [index, note] of notes.entries()) {
			try {
				if (result.notes.some(saved => saved.path === note.path && saved.side === note.side && saved.line === note.line)) {
					throw new Error("Duplicate diff anchor.");
				}
				snapshot = appendComment(snapshot, { ...note, id: randomUUID(), author: "agent", createdAt: new Date().toISOString() });
				result.notes.push({ ...note, body: note.body.trim() });
			} catch (error) { result.rejected.push(`Note ${index + 1}: ${orcaError(error)}`); }
		}
		signal.throwIfAborted();
		const published = publishReviewSnapshot(draft.worktree, snapshot);
		result.snapshotPath = published.snapshotPath;
		await openPublishedReview(pi.exec, published, signal);
		result.opened = true;
	} catch (error) {
		if (!result.snapshotPath) result.notes = [];
		result.error = `${result.snapshotPath ? "Could not open Orca Review" : "Could not save the Orca Review snapshot"}: ${orcaError(error)}`;
	}
	return result;
}

/** Only the matching orientation turn can read or publish. The first open claims the draft. */
export function createOrcaAssistTurn(pi: ExtensionAPI) {
	type Turn = {
		draft: OrcaDraft; signal: AbortSignal; cancel: AbortController; ownsContext: (ctx: ExtensionContext) => boolean;
		finishing?: Promise<ReviewResult>;
	};
	let turn: Turn | undefined, registered = false;
	function clear() {
		const previous = turn;
		turn = undefined;
		previous?.cancel.abort();
		if (previous) {
			const tools = pi.getActiveTools();
			if (tools.includes(orcaAssistTool)) pi.setActiveTools(tools.filter(name => name !== orcaAssistTool));
		}
	}
	function owns(current: Turn, ctx: ExtensionContext) {
		return turn === current && !current.signal.aborted && !ctx.hasPendingMessages() && current.ownsContext(ctx);
	}
	function finish(current: Turn, ctx: ExtensionContext, notes: Note[], signal?: AbortSignal) {
		const bounded = signal ? AbortSignal.any([signal, current.signal]) : current.signal;
		bounded.throwIfAborted();
		// Claim synchronously before any side effect, even if multiple model tool calls arrive together.
		return current.finishing ??= Promise.resolve().then(() => {
			if (!owns(current, ctx)) return { opened: false, notes: [], rejected: [], error: "Orca assist is no longer active in this orientation." };
			return publishAssistReview(pi, current.draft, notes, bounded);
		});
	}
	const registerTool = () => pi.registerTool({
		name: orcaAssistTool, label: "PR Assist: Orca Review", exposure: "model-only", defaultActive: false,
		description: "Read the exact local snapshot for the current /pr assist --orca orientation, or publish it once and open it as an ordinary Orca Review tab with zero to three optional reading notes.",
		parameters: requestSchema,
		async execute(_id, params, signal, _onUpdate, ctx) {
			const current = turn;
			if (!current || !owns(current, ctx) || signal?.aborted || params.diffId !== current.draft.snapshot.diffId) {
				throw new Error("No matching pinned snapshot is active in this PR orientation.");
			}
			if (params.action === "read") {
				if (params.notes !== undefined) throw new Error("Read does not accept notes.");
				return { content: [{ type: "text", text: snapshotPage(current.draft.snapshot, params.path, params.offset) }], details: undefined };
			}
			if (params.path !== undefined || params.offset !== undefined || (params.notes?.length ?? 0) > 3) throw new Error("Open takes at most three notes, and no path or offset.");
			const result = await finish(current, ctx, params.notes ?? [], signal);
			return { content: [{ type: "text", text: JSON.stringify(result) }], details: undefined };
		},
	});
	return {
		start(draft: OrcaDraft, signal: AbortSignal, ownsContext: Turn["ownsContext"]) {
			if (!registered) { registerTool(); registered = true; }
			const tools = pi.getActiveTools();
			const cancel = new AbortController();
			turn = { draft, signal: AbortSignal.any([signal, cancel.signal]), cancel, ownsContext };
			if (!tools.includes(orcaAssistTool)) pi.setActiveTools([...tools, orcaAssistTool]);
		},
		clear,
		async settle(aborted: boolean, ctx: ExtensionContext) {
			const current = turn;
			try {
				if (!current || current.finishing || aborted || !owns(current, ctx)) return;
				// If the model didn't request opening, still honor the opt-in without another chat turn.
				const result = await finish(current, ctx, []);
				if (!owns(current, ctx)) return;
				ctx.ui.notify(result.opened ? `Opened an ordinary Orca Review tab: ${result.snapshotPath}` :
					`${result.error}${result.snapshotPath ? `\nSnapshot saved: ${result.snapshotPath}` : ""}`, result.opened ? "info" : "warning");
			} finally { if (turn === current) clear(); }
		},
	};
}
