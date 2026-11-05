import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RpcClient } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it } from "vitest";
import { controlCall } from "../../src/coordination/client.ts";
import { teamPaths } from "../../src/coordination/paths.ts";

const cleanups: (() => unknown | Promise<unknown>)[] = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup(); });

async function launch(args: string[]) {
    const root = mkdtempSync("/tmp/pi-team-startup-");
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    const paths = teamPaths(root);
    cleanups.push(async () => {
        if (existsSync(paths.socket)) await controlCall(paths, "stop", {}).catch(() => {});
        await expect.poll(() => existsSync(paths.socket)).toBe(false);
    });
    const client = new RpcClient({
        cliPath: resolve("node_modules/@earendil-works/pi-coding-agent/dist/cli.js"),
        cwd: root,
        provider: "anthropic", model: "claude-sonnet-4-5",
        // Synthetic auth selects a deterministic model; these tests never send provider requests.
        env: { PI_CODING_AGENT_DIR: root, PI_OFFLINE: "1", ANTHROPIC_API_KEY: "synthetic-offline-test-key" },
        args: ["--offline", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes", "-e", resolve("extensions/coordination/index.ts"), ...args],
    });
    cleanups.push(() => client.stop());
    const events: unknown[] = [];
    client.onEvent(event => events.push(event));
    await client.start();
    const state = await client.getState(); // RPC is ready only after awaited session_start handlers.
    return { root, paths, client, state, events };
}

it("real Pi CLI parses team flags, cold-enrolls before input, and ignores flags on /new", async () => {
    const s = await launch(["--team-room", "catalog", "--team-name", "researcher"]);
    expect(s.events).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_error" })]));
    expect(s.events).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_ui_request", method: "confirm" })]));
    const db = new DatabaseSync(s.paths.database, { readOnly: true });
    let roomId: string;
    try {
        const participant = db.prepare("SELECT room_id,session_id,role FROM participants WHERE name='researcher'").get();
        expect(participant).toMatchObject({ session_id: s.state.sessionId, role: "worker" });
        roomId = participant!.room_id as string;
    } finally { db.close(); }
    expect((await controlCall(s.paths, "status", { roomId })).participants).toMatchObject([{ name: "researcher", presence: "connected" }]);
    expect(s.state.messageCount).toBe(0); // Enrollment makes no provider calls and doesn't invent a kickoff prompt.
    expect(await s.client.newSession()).toEqual({ cancelled: false });
    expect((await s.client.getState()).sessionId).not.toBe(s.state.sessionId);
    await expect.poll(async () => (await controlCall(s.paths, "status", { roomId })).participants[0]?.presence).toBe("disconnected");
    expect(s.events).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_error" })]));
}, 30_000);

it.each([
    ["--team-room", "catalog"],
    ["--team-room=catalog", "--team-name=bad name"],
])("real Pi CLI reports invalid enrollment without bootstrapping the broker: %j", async (...args) => {
    const s = await launch(args);
    expect(s.events).toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_error", error: expect.stringContaining("Team startup enrollment failed") })]));
    expect(existsSync(s.paths.control)).toBe(false);
    expect(existsSync(s.paths.database)).toBe(false);
    expect(s.state.messageCount).toBe(0);
}, 30_000);
