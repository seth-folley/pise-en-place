import { execFileSync } from "node:child_process";
import { chmod, link, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";
import { agentLabel, reviewRef } from "../orca/plugins/orca-review/notify-protocol.mts";
import { notifications } from "../orca/plugins/orca-review/notify-service.mts";
import { readSnapshot, serializeSnapshot, type Snapshot } from "../orca/plugins/orca-review/review-format.mts";

const plugin = resolve("orca/plugins/orca-review");

async function setup(duplicates = false) {
  const scratch = await realpath(await mkdtemp(join(tmpdir(), "orca-review-notify-")));
  const home = join(scratch, "home");
  const root = join(scratch, "checkout");
  await mkdir(home);
  await mkdir(root);
  const command = (cwd: string, executable: string, ...args: string[]) => execFileSync(executable, args, {
    cwd, encoding: "utf8", env: { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" },
  }).trim();
  command(root, "git", "init", "-q");
  const workspace = { id: "repo::" + root, path: root, hostId: "local" };
  const gitView = { ...workspace, worktreeId: workspace.id, workspaceKind: "git", isActive: true };
  const worktrees = [gitView, { ...gitView, worktreeId: "other", path: join(scratch, "other"), isActive: false }];
  const capture = (cwd = root) => command(cwd, process.execPath, join(plugin, "capture.mts"));
  const dir = join(root, ".tmp", "orca-review");
  await mkdir(dir, { recursive: true });
  const file = join(dir, "unstaged-1234abcd.orca-review.json");
  const snapshot: Snapshot = {
    version: 1, diffId: "1".repeat(64), scope: "unstaged", capturedAt: "2026-01-01T00:00:00.000Z",
    files: [{ path: "sample.ts", status: "M", patch: "diff --git a/sample.ts b/sample.ts\n@@ -1 +1 @@\n-old\n+new\n" }],
    comments: [{
      id: "thread-1", author: "human", path: "sample.ts", side: "new", line: 1,
      body: "This text should never be placed in an agent launch command.", createdAt: "2026-01-01T00:00:00.000Z",
    }],
  };
  await writeFile(file, serializeSnapshot(snapshot));
  const calls: string[][] = [];
  const session = { worktreeId: workspace.id, hostId: "local", state: "done" };
  const terminal = { ...session, kind: "terminal", agent: "pi", title: "Runtime title" };
  const terminalPlace = { worktreeId: workspace.id, connected: true, tabId: "tab" };
  const service = notifications(async (args) => {
    calls.push(args);
    switch (args.slice(0, 2).join(" ")) {
      case "worktree ps": return { worktrees };
      case "agent list": return { agents: [
        { ...session, orcaSessionId: "aa11", kind: "chat", agent: "codex", paneKey: "chat:1", title: "Code chat" },
        { ...terminal, orcaSessionId: "aaaabbbb-1", paneKey: "tab:leaf" },
        { ...terminal, orcaSessionId: "aa33", paneKey: "old:leaf", title: "Sleeping" },
        { ...session, orcaSessionId: "aa44", kind: "chat", paneKey: "chat:2", title: "Other", worktreeId: "other" },
        ...(duplicates ? [
          { ...terminal, orcaSessionId: "aaaabbbb-2", paneKey: "tab:leaf2" },
          { ...terminal, orcaSessionId: "aaaabbbb-1", paneKey: "tab:leaf3" },
          { ...session, orcaSessionId: "aa11", kind: "chat", agent: "codex", paneKey: "chat:3", title: "Code chat" },
        ] : []),
      ] };
      case "terminal list": return {
        terminals: [
          { ...terminalPlace, handle: "term_ab12", leafId: "leaf" },
          ...(duplicates ? [
            { ...terminalPlace, handle: "term_ab13", leafId: "leaf2" },
            { ...terminalPlace, handle: "term_ab14", leafId: "leaf3" },
          ] : []),
        ],
        visualLayouts: [{ worktreeId: workspace.id, root: {
          type: "split",
          first: { type: "group", tabs: [{ tabId: "other", title: "Other tab" }] },
          second: { type: "group", tabs: [{ tabId: "tab", title: "Diff reviewer" }] },
        } }],
      };
      case "agent installed": return { agents: [{ id: "codex", name: "Codex" }, { id: "pi", name: "Pi", default: true }] };
      default: return {};
    }
  }, "/local/review tools/comment's file.mts", home);
  const cleanup = () => rm(scratch, { recursive: true, force: true });
  return { root, file, snapshot, workspace, calls, service, ref: await reviewRef(snapshot),
    scratch, command, capture, cleanup, gitView, worktrees };
}

test("lists only live agents in this worktree and offers installed agents for immediate launch", async () => {
  const env = await setup();
  try {
    const { workspaceId, agents } = await env.service.list(env.ref);
    expect(workspaceId).toBe(env.workspace.id);
    expect(agents.map(({ name, kind }) => [name, kind])).toEqual([
      ["Code chat", "chat"], ["Diff reviewer", "terminal"], ["Pi", "new"], ["Codex", "new"],
    ]);
    expect(agents.map(agentLabel)).toEqual([
      "Code chat — Codex · Chat · Done", "Diff reviewer — Pi · Terminal · Done", "Pi — Default", "Codex",
    ]);
    expect(env.calls.find(([cmd]) => cmd === "terminal")).toContain("--include-visual-layouts");
    for (const agent of agents.slice(0, 3)) {
      await env.service.send({ ...env.ref, workspaceId, key: agent.key });
    }
    const chat = env.calls.find(([cmd, action]) => cmd === "agent" && action === "send")!;
    expect(chat.slice(0, 3)).toEqual(["agent", "send", "orca_session_id:aa11"]);
    expect(chat.at(-1)).toContain(env.file);
    expect(chat.at(-1)).toContain("Read the diff and all existing discussions");
    expect(chat.at(-1)).toContain('--reply-to THREAD_ID "Your reply"');
    expect(chat.at(-1)).toContain('"FILE_PATH" SIDE LINE "Your finding"');
    expect(chat.at(-1)).toContain(`'/local/review tools/comment'"'"'s file.mts'`);
    expect(chat.at(-1)).not.toContain(env.snapshot.comments[0].body);
    expect(chat.at(-1)).not.toContain("thread-1");
    const mail = env.calls.find(([cmd]) => cmd === "orchestration")!;
    expect(mail.slice(0, 8)).toEqual(["orchestration", "send", "--to", "term_ab12", "--type", "question", "--from", "local-review"]);
    const launch = env.calls.find(([cmd, action]) => cmd === "agent" && action === "launch")!;
    expect(launch.slice(0, 7)).toEqual(["agent", "launch", "--agent", "pi", "--worktree", `id:${workspaceId}`, "--prompt"]);
    expect(env.calls.some(([cmd, action]) => cmd === "terminal" && action === "send")).toBe(false);
  } finally {
    await env.cleanup();
  }
});

test("differentiates matching labels and keeps the selected pane as the recipient", async () => {
  const env = await setup(true);
  try {
    const { workspaceId, agents } = await env.service.list(env.ref);
    const terminals = agents.filter(({ kind }) => kind === "terminal");
    expect(terminals.map(agentLabel)).toEqual([
      "Diff reviewer — Pi · Terminal · Done · ID aaaabbbb-1 / Pane 1",
      "Diff reviewer — Pi · Terminal · Done · ID aaaabbbb-2",
      "Diff reviewer — Pi · Terminal · Done · ID aaaabbbb-1 / Pane 2",
    ]);
    expect(agents.filter(({ kind }) => kind === "chat").map(agentLabel)).toEqual(["Code chat — Codex · Chat · Done"]);
    await env.service.send({ ...env.ref, workspaceId, key: terminals[2].key });
    expect(env.calls.find(([cmd]) => cmd === "orchestration")?.slice(2, 4)).toEqual(["--to", "term_ab14"]);
  } finally {
    await env.cleanup();
  }
});

test.each(["branch", "pr"] as const)("finds captured %s reviews for toolbar notification", async (scope) => {
  const env = await setup();
  try {
    await rm(env.file);
    const snapshot = { ...env.snapshot, scope, revision: {
      base: "1".repeat(40), head: "2".repeat(40), mergeBase: "3".repeat(40),
      ...(scope === "pr" ? { pr: "https://github.com/example/sample/pull/9" } : {}),
    } };
    const storage = join(env.root, scope === "pr" ? "tmp" : ".tmp", "orca-review");
    await mkdir(storage, { recursive: true });
    await writeFile(join(storage, `${scope}-1234abcd.orca-review.json`), serializeSnapshot(snapshot));
    expect((await env.service.list(await reviewRef(snapshot))).agents.length).toBeGreaterThan(0);
  } finally {
    await env.cleanup();
  }
});

test("can start an agent for a review with a diff but no comments", async () => {
  const env = await setup();
  try {
    const snapshot = { ...env.snapshot, comments: [] };
    await writeFile(env.file, serializeSnapshot(snapshot));
    const ref = await reviewRef(snapshot);
    const { workspaceId, agents } = await env.service.list(ref);
    await env.service.send({ ...ref, workspaceId, key: agents.find(({ kind }) => kind === "new")!.key });
    const launch = env.calls.find(([cmd, action]) => cmd === "agent" && action === "launch")!;
    expect(launch.at(-1)).toContain("even if no comments exist yet");
  } finally {
    await env.cleanup();
  }
});

test("refuses to send from a changed workspace or an unsaved or stale review", async () => {
  const env = await setup();
  try {
    const { workspaceId, agents } = await env.service.list(env.ref);
    const key = agents[0].key;
    await expect(env.service.send({ ...env.ref, workspaceId: "changed", key })).rejects.toThrow("workspace changed");
    await expect(env.service.send({ ...env.ref, workspaceId, key: "missing" })).rejects.toThrow("no longer available");
    const edited = {
      ...env.snapshot,
      comments: env.snapshot.comments.map((note) => ({ ...note, body: "Same comment ID, new content" })),
    };
    const editedRef = await reviewRef(edited);
    await expect(env.service.list(editedRef)).rejects.toThrow("Save the Review tab");
    await writeFile(env.file, serializeSnapshot(edited));
    await expect(env.service.send({ ...env.ref, workspaceId, key })).rejects.toThrow("latest snapshot");
    await rm(env.file);
    await expect(env.service.send({ ...env.ref, workspaceId, key })).rejects.toThrow("Open a snapshot");
    expect(env.calls.some(([, action]) => ["send", "launch"].includes(action))).toBe(false);
  } finally {
    await env.cleanup();
  }
});

test.each(["folder-workspace", "git"])("finds saved global comments and routes the external Review folder (%s) to its Git worktree", async (workspaceKind) => {
  const env = await setup();
  try {
    await writeFile(join(env.root, "sample.ts"), "old\n");
    env.command(env.root, "git", "add", "sample.ts");
    await writeFile(join(env.root, "sample.ts"), "new\n");
    const path = env.capture();
    const snapshot = readSnapshot(await readFile(path, "utf8"));
    env.command(env.root, process.execPath, join(plugin, "comment.mts"), path, snapshot.diffId,
      "sample.ts", "new", "1", "Saved outside the checkout");
    const saved = readSnapshot(await readFile(path, "utf8"));
    expect(saved.comments[0].body).toBe("Saved outside the checkout");
    const ref = await reviewRef(saved);

    expect((await env.service.list(ref)).workspaceId).toBe(env.workspace.id);
    expect((await env.service.list(env.ref)).workspaceId).toBe(env.workspace.id);
    await expect(env.service.list(await reviewRef(snapshot))).rejects.toThrow("Save the Review tab");

    env.gitView.isActive = false;
    const folder = { ...env.gitView, path: dirname(path), worktreeId: "folder:review", workspaceKind, isActive: true };
    env.worktrees.push(folder);
    const { workspaceId, agents } = await env.service.list(ref);
    expect(workspaceId).toBe(folder.worktreeId);
    const send = { ...ref, workspaceId, key: agents.find(({ kind }) => kind === "new")!.key };
    await env.service.send(send);
    const launch = env.calls.find(([cmd, action]) => cmd === "agent" && action === "launch")!;
    expect(launch).toContain(`id:${env.workspace.id}`);
    expect(launch.at(-1)).toContain(path);

    env.worktrees.push({ ...env.gitView, worktreeId: "duplicate-orca-registration" });
    await expect(env.service.list(ref)).rejects.toThrow("originating local Git worktree");
    env.worktrees.pop();

    // Switching the displayed workspace invalidates even a picker for the same origin.
    folder.isActive = false;
    env.gitView.isActive = true;
    await expect(env.service.send(send)).rejects.toThrow("workspace changed");
  } finally {
    await env.cleanup();
  }
});

test("rejects an unrelated worktree and symlink or hard-link aliases to its review", async () => {
  const env = await setup();
  try {
    env.command(env.root, "git", "-c", "user.name=Review Test", "-c", "user.email=review@example.invalid",
      "commit", "--allow-empty", "-qm", "initial");
    const sibling = join(env.scratch, "other");
    env.command(env.root, "git", "worktree", "add", "--detach", sibling);
    const other = env.capture(sibling);
    const ref = await reviewRef(readSnapshot(await readFile(other, "utf8")));
    const own = env.capture();
    const alias = join(dirname(own), "unstaged-aabbccdd.orca-review.json");

    await expect(env.service.list(ref)).rejects.toThrow("Open a snapshot");
    await symlink(other, alias);
    await expect(env.service.list(ref)).rejects.toThrow("Open a snapshot");
    await rm(alias);
    await link(other, alias);
    await expect(env.service.list(ref)).rejects.toThrow("Open a snapshot");
    await rm(alias);

    // A legacy directory cannot redirect discovery to another checkout/storage folder.
    await chmod(dirname(dirname(env.file)), 0o777);
    await expect(env.service.list(env.ref)).rejects.toThrow("Open a snapshot");
    await chmod(dirname(dirname(env.file)), 0o700);
    await rename(dirname(env.file), join(env.scratch, "old-legacy"));
    await symlink(dirname(other), dirname(env.file), "dir");
    await expect(env.service.list(ref)).rejects.toThrow("Open a snapshot");

    // Do not infer the origin from a lookalike folder outside the storage root.
    env.gitView.isActive = false;
    const outside = join(env.scratch, basename(dirname(other)));
    await symlink(dirname(other), outside, "dir");
    env.worktrees.push({ ...env.gitView, path: outside, worktreeId: "folder:fake", workspaceKind: "folder-workspace", isActive: true });
    await expect(env.service.list(ref)).rejects.toThrow("local Orca Git worktrees");
  } finally {
    await env.cleanup();
  }
});

test.skipIf(process.getuid?.() === 0)("does not assume a unique match when a candidate is unreadable", async () => {
  const env = await setup();
  try {
    const path = env.capture();
    const contents = await readFile(path, "utf8");
    const ref = await reviewRef(readSnapshot(contents));
    await writeFile(join(dirname(env.file), basename(path)), contents, { mode: 0o000 });
    await expect(env.service.list(ref)).rejects.toThrow("Could not inspect saved review");
  } finally {
    await env.cleanup();
  }
});

test("fails closed for duplicate snapshots across new and legacy storage or substituted metadata", async () => {
  const env = await setup();
  try {
    const path = env.capture();
    const original = await readFile(path, "utf8");
    const ref = await reviewRef(readSnapshot(original));
    const duplicate = join(dirname(env.file), basename(path));
    await writeFile(duplicate, original);
    await expect(env.service.list(ref)).rejects.toThrow("More than one saved file matches");
    await rm(duplicate);

    const metadata = join(dirname(path), "worktree.json");
    const info = JSON.parse(await readFile(metadata, "utf8"));
    await writeFile(metadata, JSON.stringify({ ...info, gitCommonDir: env.scratch }));
    await expect(env.service.list(ref)).rejects.toThrow("does not match this Git worktree");
    env.gitView.isActive = false;
    env.worktrees.push({ ...env.gitView, path: dirname(path), worktreeId: "folder:review", workspaceKind: "folder-workspace", isActive: true });
    await expect(env.service.list(ref)).rejects.toThrow("does not match this Git worktree");
  } finally {
    await env.cleanup();
  }
});
