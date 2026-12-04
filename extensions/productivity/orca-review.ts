import type { ExecResult, ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { isAbsolute, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { Type, type Static } from "typebox";
import type { PublishedReview } from "../../orca/plugins/orca-review/worktree-storage.mts";
import { PISE_TOOL_NAMESPACE } from "../../src/shared/tool-namespace.ts";

export const captureReviewScript = fileURLToPath(new URL("../../orca/plugins/orca-review/capture.mts", import.meta.url));
const usage = "Usage: /orca-review [--unstaged | --staged | --base <ref> | --pr <number-or-GitHub-URL>]\nDefault: unstaged tracked edits in this worktree.";
const flags = ["--unstaged", "--staged", "--base", "--pr", "--help"];

const paramsSchema = Type.Object({
	staged: Type.Optional(Type.Boolean({ description: "Set true for staged edits. Omit all options for unstaged tracked edits." })),
	base: Type.Optional(Type.String({ description: "Local Git base ref or commit to compare with local HEAD, using their merge base." })),
	pr: Type.Optional(Type.String({ description: "Published GitHub PR number (as a string) or full PR URL." })),
}, { additionalProperties: false });
type Target = Static<typeof paramsSchema>;

const outputSchema = Type.Object({
	opened: Type.Boolean(),
	snapshotPath: Type.Optional(Type.String({ description: "Absolute path to the saved snapshot, even when opening the tab failed." })),
	error: Type.Optional(Type.String()),
}, { additionalProperties: false });
type Result = Static<typeof outputSchema>;

function commandTarget(input: string): Target | undefined {
	const args = input.trim() ? input.trim().split(/\s+/) : [];
	const [flag, value] = args;
	if (args.length === 0 || (args.length === 1 && flag === "--unstaged")) return {};
	if (args.length === 1 && flag === "--staged") return { staged: true };
	if (args.length === 2 && !value.startsWith("-")) {
		if (flag === "--base") return { base: value };
		if (flag === "--pr") return { pr: value };
	}
	return undefined;
}

function captureArgs({ staged, base, pr }: Target): string[] {
	const targets = Number(staged === true) + Number(base !== undefined) + Number(pr !== undefined);
	if (targets > 1) throw new Error("Choose only one target: staged, base, or pr.");
	if (base !== undefined || pr !== undefined) {
		const value = (base ?? pr ?? "").trim();
		if (!value || value.startsWith("-")) throw new Error("Pass a Git base ref, PR number, or GitHub PR URL after the flag.");
		return [base !== undefined ? "--base" : "--pr", value];
	}
	return staged ? ["--staged"] : [];
}

function orcaResult(result: ExecResult): unknown {
	let response: { ok?: unknown; result?: unknown; error?: { message?: unknown } } | undefined;
	try { response = JSON.parse(result.stdout); } catch { /* Some CLI errors are plain text. */ }
	if (result.code === 0 && response?.ok === true) return response.result;
	if (typeof response?.error?.message === "string") throw new Error(response.error.message);
	throw new Error(result.stderr.trim() || result.stdout.trim() || "Check that the Orca CLI is installed and Orca Desktop is running with Local Review approved and enabled.");
}

export async function openPublishedReview(exec: ExtensionAPI["exec"], { snapshotPath, worktreeRoot: root }: PublishedReview, signal?: AbortSignal): Promise<void> {
	if (signal?.aborted) throw new Error("Opening the Review tab was canceled.");
	if (!root) throw new Error("No safe Git-ignored snapshot location in this worktree (tmp/orca-review/ or .tmp/orca-review/). Saved privately without opening a separate project.");
	// The scoped file command cannot register an external folder. Check the plugin first
	// so an unavailable custom editor doesn't silently open the snapshot as plain JSON.
	const listed = await exec("orca", ["plugin", "list", "--environment", "local", "--json"], { cwd: root, signal, timeout: 5_000 });
	if (signal?.aborted) throw new Error("Opening the Review tab was canceled.");
	if (listed.killed) throw new Error("Checking the Local Review plugin timed out.");
	const result = orcaResult(listed) as { plugins?: unknown } | undefined;
	if (!Array.isArray(result?.plugins) || !result.plugins.some(plugin =>
		plugin?.pluginKey === "local.local-review" && (plugin.status === "idle" || plugin.status === "running"))) {
		throw new Error("The Local Review plugin must be approved and enabled in Orca Desktop.");
	}
	const args = ["file", "open", "--path", relative(root, snapshotPath), "--worktree", `path:${root}`, "--focus", "--environment", "local", "--json"];
	const opened = await exec("orca", args, { cwd: root, signal, timeout: 15_000 });
	if (signal?.aborted || opened.killed) throw new Error(signal?.aborted ? "Opening the Review tab was canceled; Orca may already have accepted the request." : "Opening the Review tab timed out; Orca may already have accepted the request.");
	orcaResult(opened);
}

async function openReview(exec: ExtensionAPI["exec"], cwd: string, target: Target, signal?: AbortSignal): Promise<Result> {
	let snapshotPath: string | undefined;
	try {
		const args = captureArgs(target);
		if (signal?.aborted) throw new Error("Orca Review canceled.");
		const capture = await exec("node", [captureReviewScript, "--placement-json", ...args], { cwd, signal, timeout: 240_000 });
		if (capture.killed) throw new Error(signal?.aborted ? "Snapshot capture canceled." : "Snapshot capture timed out.");
		if (capture.code !== 0) {
			throw new Error(capture.stderr.trim() || "Could not capture review. Check that Node 22.18+ and Git are installed.");
		}
		let published: PublishedReview | undefined;
		try { published = JSON.parse(capture.stdout); } catch { /* Validate the machine result below. */ }
		if (typeof published?.snapshotPath !== "string" || !isAbsolute(published.snapshotPath) || !published.snapshotPath.endsWith(".orca-review.json") ||
			(published.worktreeRoot !== undefined && (typeof published.worktreeRoot !== "string" || !isAbsolute(published.worktreeRoot)))) {
			throw new Error("Capture did not return valid review snapshot placement.");
		}
		snapshotPath = published.snapshotPath;
		await openPublishedReview(exec, published, signal);
		return { opened: true, snapshotPath };
	} catch (error) {
		return {
			opened: false,
			...(snapshotPath ? { snapshotPath } : {}),
			error: stripVTControlCharacters(error instanceof Error ? error.message : String(error)),
		};
	}
}

function formatResult({ opened, snapshotPath, error }: Result): string {
	if (opened) return `Opened Orca Review: ${snapshotPath}`;
	if (snapshotPath) return `Could not open the Review tab: ${error}\nSnapshot saved: ${snapshotPath}`;
	return error ?? "Could not start Orca Review.";
}

export default function orcaReviewExtension(pi: ExtensionAPI) {
	pi.registerCommand("orca-review", {
		description: "Open Orca Review for unstaged edits, staged edits, a base ref, or a GitHub PR",
		getArgumentCompletions: prefix => {
			const matches = flags.filter(flag => flag.startsWith(prefix));
			return matches.length ? matches.map(flag => ({ value: flag, label: flag })) : null;
		},
		async handler(args, ctx) {
			if (args.trim() === "--help") return ctx.ui.notify(usage, "info");
			const target = commandTarget(args);
			if (!target) return ctx.ui.notify(usage, "error");
			const result = await openReview(pi.exec, ctx.cwd, target);
			ctx.ui.notify(stripVTControlCharacters(formatResult(result)), result.opened ? "info" : "error");
		},
	});

	pi.registerTool({
		name: "open_orca_review",
		label: "Open Orca Review",
		namespace: PISE_TOOL_NAMESPACE,
		description: "Capture a diff in the current Git worktree and open it in local Orca Desktop. Choose at most one target. Does not audit the diff, notify agents, comment, or post to GitHub.",
		promptSnippet: "Open a pinned diff in Orca Desktop when the user asks to open an Orca Review.",
		promptGuidelines: ["Use the orca-review skill to select the intended target and handle inline discussions. Use open_orca_review only when the user asks to open a new Orca Review, not to discuss an existing snapshot or for ordinary PR orientation."],
		parameters: paramsSchema,
		outputSchema,
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			const result = await openReview(pi.exec, ctx.cwd, params, signal);
			return {
				content: [{ type: "text", text: stripVTControlCharacters(formatResult(result)) }],
				details: result,
				structuredContent: result,
				isError: !result.opened,
			};
		},
	});
}
