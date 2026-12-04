import type { ExecResult, ExtensionAPI, ExtensionCommandContext, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { describe, expect, it, vi } from "vitest";
import orcaReview from "../extensions/productivity/orca-review.ts";
import { captureAssistReview } from "../extensions/productivity/pr-assist/orca.ts";
import { baseSha, headSha, mergeSha, pinnedSnapshot, prepared, target } from "./fixtures/pr-assist.ts";

const root = "/checkout with spaces", cwd = `${root}/subdir`;
const relativePath = "tmp/orca-review/unstaged-1234abcd.orca-review.json";
const snapshotPath = `${root}/${relativePath}`;
const privatePath = "/home/Reviewer Account/.local/share/orca-review/worktrees/checkout-with-spaces-1234567890abcdef/unstaged-1234abcd.orca-review.json";
const result = (extra: Partial<ExecResult> = {}): ExecResult => ({ stdout: "", stderr: "", code: 0, killed: false, ...extra });
const captureOutput = (placement = { snapshotPath, worktreeRoot: root } as { snapshotPath: string; worktreeRoot?: string }) =>
	result({ stdout: JSON.stringify(placement) });
const pluginList = result({ stdout: '{"ok":true,"result":{"plugins":[{"pluginKey":"local.local-review","status":"idle"}]}}' });

function setup(placement?: { snapshotPath: string; worktreeRoot?: string }) {
	const exec = vi.fn<ExtensionAPI["exec"]>()
		.mockResolvedValueOnce(captureOutput(placement))
		.mockResolvedValueOnce(pluginList)
		.mockResolvedValueOnce(result({ stdout: '{"ok":true,"result":{"opened":true}}' }));
	const registerCommand = vi.fn<ExtensionAPI["registerCommand"]>();
	const registerTool = vi.fn<ExtensionAPI["registerTool"]>();
	orcaReview({ registerCommand, registerTool, exec } as unknown as ExtensionAPI);
	const command = registerCommand.mock.calls[0][1];
	const tool = registerTool.mock.calls[0][0];
	const notify = vi.fn();
	return {
		exec, registerCommand, tool, notify,
		command: (args: string) => command.handler(args, { cwd, ui: { notify } } as unknown as ExtensionCommandContext),
		complete: (prefix: string) => command.getArgumentCompletions?.(prefix),
		call: (params: Record<string, unknown>, signal?: AbortSignal) =>
			tool.execute("review", params, signal, undefined, { cwd } as ExtensionToolContext),
	};
}

describe("pinned PR assist capture handoff", () => {
	const worktree = { version: 1, worktreePath: "/checkout", gitCommonDir: "/checkout/.git", gitCommonDirId: "1:2:3" };
	it("reuses prepared PR identity and full SHAs without another resolve or open", async () => {
		const exec = vi.fn<ExtensionAPI["exec"]>().mockResolvedValue(result({ stdout: JSON.stringify({ worktree, snapshot: pinnedSnapshot() }) }));
		const signal = new AbortController().signal;
		expect(await captureAssistReview(exec, cwd, prepared(), signal)).toEqual({ worktree, snapshot: pinnedSnapshot() });
		expect(exec).toHaveBeenCalledExactlyOnceWith("node", [expect.stringContaining("/capture.mts"), "--no-fetch", "--pinned-pr", target.url, baseSha, headSha],
			expect.objectContaining({ cwd, signal }));
	});

	it.each([{ pr: "https://github.com/example/app/pull/43" }, { base: headSha }, { head: baseSha }, { mergeBase: headSha }])("rejects a snapshot with mismatched revisions or identity: %j", async mismatch => {
		const snapshot = pinnedSnapshot();
		snapshot.revision = { ...snapshot.revision!, ...mismatch };
		const exec = vi.fn<ExtensionAPI["exec"]>().mockResolvedValue(result({ stdout: JSON.stringify({ worktree, snapshot }) }));
		const evidence = prepared();
		evidence.local = { ...evidence.local, mergeBase: mergeSha };
		await expect(captureAssistReview(exec, cwd, evidence, new AbortController().signal)).rejects.toThrow("does not match the prepared PR identity");
		expect(exec).toHaveBeenCalledTimes(1);
	});

	it("discards a late draft after cancellation", async () => {
		const controller = new AbortController();
		const exec = vi.fn<ExtensionAPI["exec"]>().mockImplementationOnce(async () => {
			controller.abort();
			return result({ stdout: JSON.stringify({ worktree, snapshot: pinnedSnapshot() }) });
		});
		await expect(captureAssistReview(exec, cwd, prepared(), controller.signal)).rejects.toThrow("canceled");
		expect(exec).toHaveBeenCalledTimes(1);
	});
});

describe("/orca-review and open_orca_review", () => {
	it.each([
		["", {}, []],
		["--unstaged", {}, []],
		["--staged", { staged: true }, ["--staged"]],
		["--base origin/main", { base: "origin/main" }, ["--base", "origin/main"]],
		["--pr 123", { pr: "123" }, ["--pr", "123"]],
		["--pr https://github.com/example/repo/pull/123", { pr: "https://github.com/example/repo/pull/123" }, ["--pr", "https://github.com/example/repo/pull/123"]],
	] as const)("routes %s and the equivalent tool target through the same flow", async (args, params, captureArgs) => {
		const command = setup();
		const tool = setup();
		await command.command(args);
		const signal = new AbortController().signal;
		const opened = await tool.call(params, signal);
		expect(command.registerCommand).toHaveBeenCalledWith("orca-review", expect.any(Object));
		expect(tool.tool.name).toBe("open_orca_review");
		expect(command.notify).toHaveBeenCalledWith(`Opened Orca Review: ${snapshotPath}`, "info");
		expect(opened).toMatchObject({ isError: false, structuredContent: { opened: true, snapshotPath } });
		for (const [fixture, callSignal] of [[command, undefined], [tool, signal]] as const) {
			expect(fixture.exec).toHaveBeenCalledTimes(3);
			expect(fixture.exec).toHaveBeenNthCalledWith(1, "node", [expect.stringMatching(/\/orca\/plugins\/orca-review\/capture\.mts$/), "--placement-json", ...captureArgs],
				expect.objectContaining({ cwd, signal: callSignal }));
			expect(fixture.exec).toHaveBeenNthCalledWith(2, "orca", ["plugin", "list", "--environment", "local", "--json"],
				expect.objectContaining({ cwd: root, signal: callSignal }));
			expect(fixture.exec).toHaveBeenNthCalledWith(3, "orca", ["file", "open", "--path", relativePath, "--worktree", `path:${root}`, "--focus", "--environment", "local", "--json"],
				expect.objectContaining({ cwd: root, signal: callSignal }));
		}
	});

	it("shows help and completions without launching a subprocess", async () => {
		const s = setup();
		await s.command("--help");
		expect(s.notify).toHaveBeenCalledWith(expect.stringContaining("Default: unstaged tracked edits"), "info");
		expect(await s.complete("--pr")).toEqual([{ value: "--pr", label: "--pr" }]);
		expect(s.exec).not.toHaveBeenCalled();
	});

	it.each(["--pr", "--base --staged", "--staged --unstaged", "123"])("rejects bad command arguments: %s", async args => {
		const s = setup();
		await s.command(args);
		expect(s.notify).toHaveBeenCalledWith(expect.stringContaining("Usage:"), "error");
		expect(s.exec).not.toHaveBeenCalled();
	});

	it.each([{ staged: true, base: "HEAD" }, { pr: "123", base: "HEAD" }, { pr: " " }, { base: "--staged" }])("rejects bad tool arguments: %j", async params => {
		const s = setup();
		expect(await s.call(params)).toMatchObject({ isError: true, structuredContent: { opened: false, error: expect.any(String) } });
		expect(s.exec).not.toHaveBeenCalled();
	});

	it("does not open Orca if capture fails", async () => {
		const s = setup();
		const error = "Could not capture review: Review storage has unsafe ownership or permissions.";
		s.exec.mockReset().mockResolvedValueOnce(result({ code: 1, stderr: error }));
		expect(await s.call({})).toMatchObject({ isError: true, structuredContent: { opened: false, error } });
		expect(s.exec).toHaveBeenCalledTimes(1);
	});

	it("returns the private fallback path without calling Orca from either entry point", async () => {
		const command = setup({ snapshotPath: privatePath }), tool = setup({ snapshotPath: privatePath });
		const error = expect.stringContaining("Saved privately without opening a separate project.");
		await command.command("");
		expect(command.notify).toHaveBeenCalledWith(expect.stringContaining(`Snapshot saved: ${privatePath}`), "error");
		expect(await tool.call({})).toMatchObject({ isError: true, structuredContent: { opened: false, snapshotPath: privatePath, error } });
		for (const fixture of [command, tool]) expect(fixture.exec).toHaveBeenCalledTimes(1);
	});

	it("keeps the snapshot path when Orca refuses to open it", async () => {
		const s = setup();
		const error = "No worktree matches the selector.";
		s.exec.mockReset()
			.mockResolvedValueOnce(captureOutput())
			.mockResolvedValueOnce(pluginList)
			.mockResolvedValueOnce(result({ code: 1, stdout: JSON.stringify({ ok: false, error: { message: error } }) }));
		const failed = await s.call({});
		expect(failed).toMatchObject({ isError: true, structuredContent: { opened: false, snapshotPath, error } });
		expect(failed.content).toEqual([{ type: "text", text: `Could not open the Review tab: ${error}\nSnapshot saved: ${snapshotPath}` }]);
		expect(s.exec).toHaveBeenCalledTimes(3);
	});

	it("does not launch Orca after the tool was canceled during capture", async () => {
		const s = setup();
		const abort = new AbortController();
		s.exec.mockReset().mockImplementationOnce(async () => {
			abort.abort();
			return captureOutput();
		});
		expect(await s.call({}, abort.signal)).toMatchObject({ isError: true, structuredContent: { opened: false, snapshotPath } });
		expect(s.exec).toHaveBeenCalledTimes(1);
	});
});
