import { mkdtempSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { RpcClient } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it } from "vitest";

const cleanups: (() => unknown | Promise<unknown>)[] = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup(); });

async function launch(args: string[]) {
    const root = mkdtempSync("/tmp/pi-safety-startup-");
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    const client = new RpcClient({
        cliPath: resolve("node_modules/@earendil-works/pi-coding-agent/dist/cli.js"),
        cwd: root,
        provider: "anthropic", model: "claude-sonnet-4-5",
        // Synthetic auth selects a deterministic model; these tests never send provider requests.
        env: { PI_CODING_AGENT_DIR: root, PI_OFFLINE: "1", ANTHROPIC_API_KEY: "synthetic-offline-test-key" },
        args: ["--offline", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes", "-e", resolve("extensions/safety/index.ts"), ...args],
    });
    cleanups.push(() => client.stop());
    const events: unknown[] = [];
    client.onEvent(event => events.push(event));
    await client.start();
    await client.getState();
    return { client, events };
}

function expectMode(events: unknown[], enabled: boolean) {
    expect(events).toEqual(expect.arrayContaining([expect.objectContaining({
        type: "extension_ui_request", method: "notify", notifyType: enabled ? "info" : "warning",
        message: expect.stringContaining(`Safety permission prompts are ${enabled ? "ON" : "OFF"}`),
    })]));
}

it.each(["off", "on"])("real Pi CLI applies --safety %s without confirmation or model calls", async mode => {
    const s = await launch(["--safety", mode]);
    expect(s.events).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_error" })]));
    expectMode(s.events, mode === "on");
    expect(s.events).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_ui_request", method: "confirm" })]));
    s.events.length = 0;
    expect(await s.client.prompt("/safety")).toBe("handled");
    expectMode(s.events, mode === "on");
    s.events.length = 0;
    expect(await s.client.prompt("/safety toggle")).toBe("handled");
    expectMode(s.events, mode !== "on");
    expect((await s.client.getState()).messageCount).toBe(0);
    expect(await s.client.newSession()).toEqual({ cancelled: false });
    s.events.length = 0;
    expect(await s.client.prompt("/safety")).toBe("handled");
    expectMode(s.events, false); // Retained CLI arguments do not override the new default.
}, 30_000);

it("real Pi CLI reports invalid safety startup mode and leaves fresh safety off", async () => {
    const s = await launch(["--safety=invalid"]);
    expect(s.events).toEqual(expect.arrayContaining([expect.objectContaining({ type: "extension_error", error: expect.stringContaining("Usage: --safety on|off") })]));
    s.events.length = 0;
    expect(await s.client.prompt("/safety")).toBe("handled");
    expectMode(s.events, false);
}, 30_000);

it("real Pi CLI defaults safety off without a flag or model calls", async () => {
    const s = await launch([]);
    expect(await s.client.prompt("/safety")).toBe("handled");
    expectMode(s.events, false);
    expect((await s.client.getState()).messageCount).toBe(0);
}, 30_000);

it("real Pi CLI rejects a missing --safety value before starting RPC", async () => {
    await expect(launch(["--safety"])).rejects.toThrow(/Extension flag "--safety" requires a value/);
}, 30_000);
