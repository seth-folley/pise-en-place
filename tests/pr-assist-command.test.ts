import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { expect, it, vi } from "vitest";
import { createPrAssistHandler, prArgumentCompletions } from "../extensions/productivity/pr-assist/command.ts";
import { pinnedSnapshot, prepared, target } from "./fixtures/pr-assist.ts";
import type { captureAssistReview } from "../extensions/productivity/pr-assist/orca.ts";
import type { preparePrAssist } from "../extensions/productivity/pr-assist/prepare.ts";

function deferred() { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; }
function setup(captureOrca = vi.fn<typeof captureAssistReview>()) {
	const handlers = new Map<string, (...args: any[]) => any>();
	const sendUserMessage = vi.fn(), sendMessage = vi.fn(), notify = vi.fn(), checkSkill = vi.fn(async () => {});
	const prepare = vi.fn<typeof preparePrAssist>(async () => prepared());
	const pi = { on: (name: string, handler: (...args: any[]) => any) => { handlers.set(name, handler); }, sendUserMessage, sendMessage } as unknown as ExtensionAPI;
	let leaf: string | null = null;
	const ctx = { mode: "tui", cwd: "/synthetic/cwd", isIdle: vi.fn(() => true), hasPendingMessages: vi.fn(() => false),
		sessionManager: { getSessionId: () => "session-1", getLeafId: () => leaf }, ui: { notify } } as unknown as ExtensionCommandContext;
	const handle = createPrAssistHandler(pi, { prepare, checkSkill, captureOrca });
	return { ctx, handle, prepare, checkSkill, captureOrca, sendUserMessage, sendMessage, notify, handlers, leaf: (value: string) => { leaf = value; } };
}
it("keeps lookup routing for bare and unknown arguments and handles help without preparation", async () => {
	const f = setup();
	for (const args of ["", "unknown", "assist-typo", "--unknown"]) expect(await f.handle(args, f.ctx)).toBe(false);
	for (const args of ["--help", "assist --help"]) expect(await f.handle(args, f.ctx)).toBe(true);
	expect(f.prepare).not.toHaveBeenCalled(); expect(f.checkSkill).not.toHaveBeenCalled(); expect(f.sendUserMessage).not.toHaveBeenCalled();
	expect(f.sendMessage).toHaveBeenCalledTimes(2); expect(f.sendMessage.mock.calls[0][0]).toMatchObject({ customType: "pr", display: true });
	expect(prArgumentCompletions("ass")).toContainEqual({ value: "assist", label: "assist" }); expect(prArgumentCompletions("assist ")).toEqual([{ value: "assist --help", label: "assist --help" }]); expect(prArgumentCompletions("bad")).toBeNull();
	const withOrca = `assist ${target.url} --orca`;
	expect(prArgumentCompletions(`assist ${target.url} --or`)).toEqual([{ value: withOrca, label: withOrca }]);
	expect(f.captureOrca).not.toHaveBeenCalled();
});
it.each(["assist", "assist 42", `assist ${target.url} extra`, "assist --help extra", "assist --url=bad", `assist --orca ${target.url}`, `assist ${target.url} --orca --orca`]) ("treats recognized malformed assist input as usage, not lookup (%s)", async args => {
	const f = setup(); expect(await f.handle(args, f.ctx)).toBe(true);
	expect(f.notify).toHaveBeenCalledWith(expect.any(String), "error"); expect(f.prepare).not.toHaveBeenCalled(); expect(f.sendUserMessage).not.toHaveBeenCalled();
});
it.each(["rpc", "json", "print"]) ("rejects non-TUI mode through the error channel before evidence (%s)", async mode => {
	const f = setup(); f.ctx.mode = mode as ExtensionCommandContext["mode"];
	await expect(f.handle(`assist ${target.url}`, f.ctx)).rejects.toThrow("TUI-only"); expect(f.prepare).not.toHaveBeenCalled();
});
it("dispatches one explicit skill request only after rechecking skill and idle state", async () => {
	const f = setup(); await f.handle(`assist ${target.url}`, f.ctx);
	expect(f.prepare).toHaveBeenCalledExactlyOnceWith(f.ctx.cwd, target, expect.any(AbortSignal)); expect(f.checkSkill).toHaveBeenCalledTimes(2);
	expect(f.captureOrca).not.toHaveBeenCalled();
	expect(f.sendUserMessage).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^\/skill:pr-assist /), { expandPromptTemplates: true });
});
it.each(["busy", "pending"]) ("rejects %s before preparation", async state => {
	const f = setup(); if (state === "busy") vi.mocked(f.ctx.isIdle).mockReturnValue(false); else vi.mocked(f.ctx.hasPendingMessages).mockReturnValue(true);
	await f.handle(`assist ${target.url}`, f.ctx); expect(f.prepare).not.toHaveBeenCalled(); expect(f.sendUserMessage).not.toHaveBeenCalled();
});
it("rejects concurrent preparation and rechecks pending messages after async work", async () => {
	const f = setup(), entered = deferred(), release = deferred();
	f.prepare.mockImplementation(async () => { entered.resolve(); await release.promise; return prepared(); });
	const first = f.handle(`assist ${target.url}`, f.ctx); await entered.promise;
	await f.handle(`assist ${target.url}`, f.ctx); expect(f.prepare).toHaveBeenCalledTimes(1);
	vi.mocked(f.ctx.hasPendingMessages).mockReturnValue(true); release.resolve(); await first;
	expect(f.sendUserMessage).not.toHaveBeenCalled(); expect(f.notify).toHaveBeenLastCalledWith(expect.stringContaining("pending user messages"), "error");
});
it.each(["session_shutdown", "session_before_tree"]) ("aborts preparation and drops late results on %s", async event => {
	const f = setup(), entered = deferred(), release = deferred(); let signal!: AbortSignal;
	f.prepare.mockImplementation(async (_cwd, _target, value) => { signal = value; entered.resolve(); await release.promise; return prepared(); });
	const first = f.handle(`assist ${target.url}`, f.ctx); await entered.promise;
	f.handlers.get(event)!({}, f.ctx); expect(signal.aborted).toBe(true); release.resolve(); await first;
	expect(f.sendUserMessage).not.toHaveBeenCalled();
});
it.each(["session_shutdown", "session_before_tree"])("cancels a late optional draft on %s without starting orientation or opening a tab", async event => {
	const f = setup(), entered = deferred(), release = deferred(); let signal!: AbortSignal;
	f.captureOrca.mockImplementation(async (_exec, _cwd, _prepared, value) => {
		signal = value; entered.resolve(); await release.promise;
		return { worktree: { version: 1, worktreePath: f.ctx.cwd, gitCommonDir: `${f.ctx.cwd}/.git`, gitCommonDirId: "1:2:3" }, snapshot: pinnedSnapshot() };
	});
	const first = f.handle(`assist ${target.url} --orca`, f.ctx); await entered.promise;
	f.handlers.get(event)!({}, f.ctx); expect(signal.aborted).toBe(true); release.resolve(); await first;
	expect(f.sendUserMessage).not.toHaveBeenCalled();
	expect(f.captureOrca).toHaveBeenCalledTimes(1);
});
it("detects changed session history even without a lifecycle callback", async () => {
	const f = setup(); f.prepare.mockImplementation(async () => { f.leaf("new-leaf"); return prepared(); });
	await f.handle(`assist ${target.url}`, f.ctx); expect(f.sendUserMessage).not.toHaveBeenCalled(); expect(f.notify).toHaveBeenLastCalledWith(expect.stringContaining("Session context changed"), "error");
});
it("stops on skill/policy failure before or after preparation and permits a later retry", async () => {
	for (const after of [false, true]) {
		const f = setup(); if (after) f.checkSkill.mockResolvedValueOnce(); f.checkSkill.mockRejectedValueOnce(new Error("Unavailable skill"));
		await f.handle(`assist ${target.url}`, f.ctx); expect(f.sendUserMessage).not.toHaveBeenCalled();
		expect(f.prepare).toHaveBeenCalledTimes(after ? 1 : 0);
		await f.handle(`assist ${target.url}`, f.ctx); expect(f.sendUserMessage).toHaveBeenCalledTimes(1);
	}
});
it("sanitizes preparation failures without dispatch and clears the preparation lock", async () => {
	const f = setup(); f.prepare.mockRejectedValueOnce(new Error("failure\u001b\n"));
	await f.handle(`assist ${target.url}`, f.ctx); expect(f.notify).toHaveBeenLastCalledWith("failure  ", "error"); expect(f.sendUserMessage).not.toHaveBeenCalled();
	await f.handle(`assist ${target.url}`, f.ctx); expect(f.sendUserMessage).toHaveBeenCalledTimes(1);
});
