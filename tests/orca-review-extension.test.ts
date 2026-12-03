import type { ExecResult, ExtensionAPI, ExtensionCommandContext, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { describe, expect, it, vi } from "vitest";
import orcaReview from "../extensions/productivity/orca-review.ts";

const cwd = "/checkout with spaces/subdir";
const snapshotPath = "/home/Reviewer Account/.local/share/orca-review/worktrees/checkout-with-spaces-1234567890abcdef/unstaged-1234abcd.orca-review.json";
const result = (extra: Partial<ExecResult> = {}): ExecResult => ({ stdout: "", stderr: "", code: 0, killed: false, ...extra });

function setup() {
	const exec = vi.fn<ExtensionAPI["exec"]>()
		.mockResolvedValueOnce(result({ stdout: `${snapshotPath}\n` }))
		.mockResolvedValueOnce(result({ stdout: '{"ok":true,"result":{}}' }));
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
			expect(fixture.exec).toHaveBeenCalledTimes(2);
			expect(fixture.exec).toHaveBeenNthCalledWith(1, "node", [expect.stringMatching(/\/orca\/plugins\/orca-review\/capture\.mts$/), ...captureArgs],
				expect.objectContaining({ cwd, signal: callSignal }));
			expect(fixture.exec).toHaveBeenNthCalledWith(2, "orca", ["plugin", "open", "local.local-review", "--environment", "local", "--editor", snapshotPath, "--json"],
				expect.objectContaining({ cwd, signal: callSignal }));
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

	it("keeps the snapshot path when Orca refuses to open it", async () => {
		const s = setup();
		const error = "Local Review requires approval.";
		s.exec.mockReset()
			.mockResolvedValueOnce(result({ stdout: snapshotPath }))
			.mockResolvedValueOnce(result({ code: 1, stdout: JSON.stringify({ ok: false, error: { message: error } }) }));
		const failed = await s.call({});
		expect(failed).toMatchObject({ isError: true, structuredContent: { opened: false, snapshotPath, error } });
		expect(failed.content).toEqual([{ type: "text", text: `Could not open the Review tab: ${error}\nSnapshot saved: ${snapshotPath}` }]);
		expect(s.exec).toHaveBeenCalledTimes(2);
	});

	it("does not launch Orca after the tool was canceled during capture", async () => {
		const s = setup();
		const abort = new AbortController();
		s.exec.mockReset().mockImplementationOnce(async () => {
			abort.abort();
			return result({ stdout: snapshotPath });
		});
		expect(await s.call({}, abort.signal)).toMatchObject({ isError: true, structuredContent: { opened: false, snapshotPath } });
		expect(s.exec).toHaveBeenCalledTimes(1);
	});
});
