import { afterEach, describe, expect, it, vi } from "vitest";
import extension from "../extensions/skills/update-agent-skills.ts";
import * as workflows from "../extensions/skills/manager/workflows.ts";
import * as updates from "../extensions/skills/manager/updates.ts";

function harness() {
	let command: any; let startup: any;
	const messages: string[] = [];
	const notify = vi.fn();
	const commands = [{ name: "skill:existing", source: "skill", sourceInfo: { scope: "user", path: "/global/existing/SKILL.md" } }];
	extension({
		registerMessageRenderer() {},
		registerCommand: (_name: string, definition: any) => { command = definition; },
		on: (event: string, handler: any) => { if (event === "session_start") startup = handler; },
		getCommands: () => commands,
		sendMessage: (message: { content: string }) => messages.push(message.content),
	} as any);
	const ctx = { hasUI: true, mode: "tui", cwd: "/tmp", isIdle: () => true, ui: { notify, setWidget() {}, confirm: vi.fn(), custom: vi.fn() } };
	return { get command() { return command; }, get startup() { return startup; }, ctx, messages, notify };
}
afterEach(() => vi.restoreAllMocks());

describe("/skillz package-owned commands", () => {
	it("advertises add and routes URL setup with loaded global names", async () => {
		const add = vi.spyOn(workflows, "addSkills").mockResolvedValue("Installed example"); const h = harness();
		expect(h.command.getArgumentCompletions("add")).toContainEqual({ value: "add", label: "add" });
		await h.command.handler("add https://github.com/o/r", h.ctx);
		expect(add).toHaveBeenCalledWith(h.ctx, "https://github.com/o/r", expect.any(Object), ["existing"]);
		expect(h.messages.at(-1)).toContain("Installed example");
	});
	it("shows add usage without accessing a repository", async () => {
		const add = vi.spyOn(workflows, "addSkills"); const h = harness();
		for (const args of ["add", "add --help", "add -h", "add one two"]) await h.command.handler(args, h.ctx);
		expect(add).not.toHaveBeenCalled(); expect(h.messages.every((message) => message.includes("/skillz add <repository-url>"))).toBe(true);
	});
	it("syncs approved pins and preserves the interval option", async () => {
		const sync = vi.spyOn(workflows, "syncSkills").mockResolvedValue("Synced"); const h = harness();
		await h.command.handler("update", h.ctx); expect(sync).toHaveBeenLastCalledWith(expect.any(Object), false);
		await h.command.handler("update --respect-interval", h.ctx); expect(sync).toHaveBeenLastCalledWith(expect.any(Object), true);
	});
	it("displays workflow errors without claiming success", async () => {
		vi.spyOn(workflows, "addSkills").mockRejectedValue(new Error("Repository unavailable")); const h = harness();
		await h.command.handler("add https://github.com/o/r", h.ctx);
		expect(h.messages.at(-1)).toContain("Skill management failed\n\nRepository unavailable");
	});
	it("does not request approval on the assumption that a queued streaming message is visible", async () => {
		const h = harness(); h.ctx.isIdle = () => false;
		vi.spyOn(workflows, "interactiveUpdate").mockImplementation(async (_ctx, _paths, _request, showReview) => {
			showReview!("Detailed review");
			await h.ctx.ui.confirm();
			return "Should not install";
		});
		await h.command.handler("interactive", h.ctx);
		expect(h.ctx.ui.confirm).not.toHaveBeenCalled();
		expect(h.messages.at(-1)).toContain("wait for it to finish");
	});
	it("shows check failures alongside valid candidates", async () => {
		vi.spyOn(updates, "checkUpdates").mockResolvedValue({ snapshot: { manifest: { skills: [] }, raw: null }, updates: [], skipped: [], failures: ["Unavailable source"] });
		const h = harness(); await h.command.handler("check", h.ctx);
		expect(h.messages.at(-1)).toContain("Unavailable source");
	});
	it("does not check or install on reload", async () => {
		const check = vi.spyOn(updates, "checkUpdates"); const h = harness();
		await h.startup({ reason: "reload" }, h.ctx); expect(check).not.toHaveBeenCalled();
	});
	it("reports startup check failures without starting installation", async () => {
		vi.spyOn(updates, "checkUpdates").mockRejectedValue(new Error("Invalid manifest")); const h = harness();
		await h.startup({ reason: "startup" }, h.ctx);
		expect(h.notify).toHaveBeenCalledWith("Skill update check failed: Invalid manifest", "warning");
	});
});
