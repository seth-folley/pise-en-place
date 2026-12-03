import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { agentLabel, reviewRef } from "../orca/plugins/orca-review/notify-protocol.mts";
import { notifications } from "../orca/plugins/orca-review/notify-service.mts";
import { serializeSnapshot, type Snapshot } from "../orca/plugins/orca-review/review-format.mts";

async function setup(duplicates = false) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "orca-review-notify-")));
  const workspace = { id: "repo::" + root, path: root, hostId: "local" };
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
      case "worktree ps": return { worktrees: [
        { ...workspace, worktreeId: workspace.id, workspaceKind: "git", isActive: true },
        { ...workspace, worktreeId: "other", workspaceKind: "git", isActive: false },
      ] };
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
  }, "/local/review tools/comment's file.mts");
  return { root, file, snapshot, workspace, calls, service, ref: await reviewRef(snapshot) };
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
    await rm(env.root, { recursive: true, force: true });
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
    await rm(env.root, { recursive: true, force: true });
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
    await writeFile(join(env.root, ".tmp", "orca-review", `${scope}-1234abcd.orca-review.json`), serializeSnapshot(snapshot));
    expect((await env.service.list(await reviewRef(snapshot))).agents.length).toBeGreaterThan(0);
  } finally {
    await rm(env.root, { recursive: true, force: true });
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
    await rm(env.root, { recursive: true, force: true });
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
    await rm(env.root, { recursive: true, force: true });
  }
});
