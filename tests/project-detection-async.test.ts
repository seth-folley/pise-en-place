import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { detectProjectAsync } from "../src/shared/project-detection.ts";
import { getDisabledProjectSkills } from "../src/shared/context-filter-config.ts";
import { createAssistCliFixture } from "./fixtures/pr-assist.ts";

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.unstubAllEnvs(); });
async function fixture(fallback = false) {
	const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "project-detection-async-"))); cleanup.push(() => rm(root, { recursive: true, force: true }));
	const cli = await createAssistCliFixture(root, { git: { "rev-parse --show-toplevel": { stdout: root },
		"config --get remote.origin.url": fallback ? { code: 1 } : { stdout: "git@github.com:example/app.git" },
		"remote get-url origin": { stdout: "https://github.com/example/app.git" } } });
	for (const [key, value] of Object.entries(cli.env)) vi.stubEnv(key, value);
	return { root, cli };
}
it.each([false, true])("detects the same origin identity asynchronously (fallback=%s)", async fallback => {
	const f = await fixture(fallback);
	const project = await detectProjectAsync(f.root, new AbortController().signal);
	expect(project).toMatchObject({ id: "github.com:example/app", gitRoot: f.root });
	expect((await f.cli.readCalls()).every(call => call.cwd === f.root)).toBe(true);
	await writeFile(path.join(f.root, "settings.json"), JSON.stringify({ contextFileFilter: { projects: { "github.com:example/app": { skills: { ignore: ["pr-assist"] } } } } }));
	const before = (await f.cli.readCalls()).length;
	expect(getDisabledProjectSkills(f.root, f.root, project)).toMatchObject({ enabled: true, skills: ["pr-assist"] });
	expect((await f.cli.readCalls()).length).toBe(before); // Supplied identity never invokes synchronous detection.
});
it("fails closed on cancellation instead of treating it as an unknown project", async () => {
	const f = await fixture(); const signal = new AbortController(); signal.abort();
	await expect(detectProjectAsync(f.root, signal.signal)).rejects.toThrow(/cancelled|limit/);
});
