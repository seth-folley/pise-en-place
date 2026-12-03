import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import {
  appendComment, appendReply, diffRows, mergeComments, readSnapshot, serializeSnapshot, splitGitDiff,
  type ReviewComment,
} from "../orca/plugins/orca-review/review-format.mts";

const demo = "orca/plugins/orca-review/examples/demo.orca-review.json";

function humanComment(overrides: Partial<ReviewComment> = {}): ReviewComment {
  return {
    id: "human-note", path: "src/review/format.ts", side: "old", line: 9,
    author: "human", body: "Cleanup happens here.", createdAt: "2026-01-01T00:00:00.000Z", ...overrides,
  };
}

test("keeps old and new line numbers separate and resets on a new hunk", () => {
  const rows = diffRows([
    "@@ -2,2 +2,3 @@", " keep", "---- marker", "++++ marker", "+second",
    "\\ No newline at end of file", "@@ -10 +11,0 @@", "-removed", "",
  ].join("\n"));
  expect(rows).toEqual([
    { kind: "hunk", text: "@@ -2,2 +2,3 @@" },
    { kind: "context", text: "keep", oldLine: 2, newLine: 2 },
    { kind: "removed", text: "--- marker", oldLine: 3 },
    { kind: "added", text: "+++ marker", newLine: 3 },
    { kind: "added", text: "second", newLine: 4 },
    { kind: "meta", text: "\\ No newline at end of file" },
    { kind: "hunk", text: "@@ -10 +11,0 @@" },
    { kind: "removed", text: "removed", oldLine: 10 },
  ]);
});

test("keeps exact Git paths and both halves of a type change", () => {
  const first = "diff --git a/from b/to\nsimilarity index 100%\n";
  const second = "diff --git a/mode b/mode\ndeleted file mode 120000\n";
  const third = "diff --git a/mode b/mode\nnew file mode 100644\n";
  const output = [
    ":100644 100644 12 12 R100", "向/old path", "new\tpath",
    ":120000 100644 34 56 T", "mode", "", first + second + third,
  ].join("\0");
  expect(splitGitDiff(output)).toEqual([
    { path: "new\tpath", oldPath: "向/old path", status: "R100", patch: first },
    { path: "mode", status: "T", patch: second + third },
  ]);
  expect(() => splitGitDiff(":000000 000000 0 0 U\0conflict\0\0* Unmerged path conflict\n"))
    .toThrow("Resolve the merge conflicts");
});

test("rejects unsupported snapshots and retains binary notices", () => {
  expect(() => readSnapshot('{"version":2}')).toThrow("version 1");
  expect(diffRows("diff --git a/blob b/blob\nBinary files a/blob and b/blob differ\n"))
    .toEqual([{ kind: "meta", text: "Binary files a/blob and b/blob differ" }]);
});

test("renders each demo hunk according to its advertised ranges", () => {
  const fixture = readSnapshot(readFileSync(demo, "utf8"));
  expect(fixture.files.map((file) => diffRows(file.patch).filter((row) => row.newLine || row.oldLine).length))
    .toEqual([11, 3, 2]);
});

test("adds standalone comments only to visible lines on the requested side", () => {
  const base = readSnapshot(readFileSync(demo, "utf8"));
  const comment = humanComment({ body: " Trimmed comment. " });
  const updated = appendComment(base, comment);
  expect(base.comments).toEqual([]);
  expect(updated.comments).toEqual([{ ...comment, body: "Trimmed comment." }]);
  expect(appendComment(updated, humanComment({ id: "other-note" })).comments).toHaveLength(2);
  expect(() => appendComment(updated, comment)).toThrow("already exists");
  expect(() => appendComment(base, humanComment({ side: "old", line: 16 }))).toThrow("not visible");
  expect(() => appendComment(base, humanComment({ body: " " }))).toThrow("Enter a comment");
});

test("merges independent additions without moving them to a different patch", () => {
  const base = readSnapshot(readFileSync(demo, "utf8"));
  const human = humanComment();
  const agent = humanComment({ id: "agent-note", author: "agent", side: "new", line: 13 });
  const mine = appendComment(base, human);
  const outside = appendComment(base, agent);
  expect(mergeComments(base, outside, mine).comments).toEqual([agent, human]);
  expect(mergeComments(base, mine, mine).comments).toEqual([human]);
  const replaced = { ...base, files: base.files.slice(1) };
  expect(mergeComments(base, replaced, mine)).toBe(replaced);
});

test("replies inherit their thread anchor and cannot become nested", () => {
  const base = readSnapshot(readFileSync(demo, "utf8"));
  const root = humanComment();
  const unrelated = humanComment({ id: "other-thread" });
  const thread = appendComment(appendComment(base, root), unrelated);
  const reply = humanComment({ id: "reply-1", author: "agent", path: "unrelated", side: "new", line: 42 });
  const updated = appendReply(thread, root.id, reply);
  expect(readSnapshot(serializeSnapshot(updated)).comments).toEqual([
    root, unrelated, { ...reply, path: root.path, side: root.side, line: root.line, replyTo: root.id },
  ]);
  expect(() => appendReply(updated, reply.id, humanComment({ id: "nested" }))).toThrow("Thread not found");
  expect(() => readSnapshot(serializeSnapshot({ ...updated, comments: updated.comments.slice(1) })))
    .toThrow("Invalid review threads");
  expect(() => readSnapshot(JSON.stringify({
    ...updated, comments: updated.comments.map((note) => note.replyTo ? { ...note, side: "new" } : note),
  }))).toThrow("Invalid review threads");
});

test("merges independent replies, keeping newly created threads and their replies together", () => {
  const base = appendComment(readSnapshot(readFileSync(demo, "utf8")), humanComment());
  const agent = humanComment({ id: "agent-reply", author: "agent" });
  const human = humanComment({ id: "human-reply" });
  const outside = appendReply(base, "human-note", agent);
  const updated = appendReply(base, "human-note", human);
  const newThread = appendComment(updated, humanComment({ id: "local-root" }));
  const mine = appendReply(newThread, "local-root", humanComment({ id: "local-reply" }));
  const merged = readSnapshot(serializeSnapshot(mergeComments(base, outside, mine)));
  expect(merged.comments.map(({ id, replyTo }) => [id, replyTo])).toEqual([
    ["human-note", undefined], ["agent-reply", "human-note"], ["human-reply", "human-note"],
    ["local-root", undefined], ["local-reply", "local-root"],
  ]);
  expect(mergeComments(base, { ...base, comments: [] }, updated).comments).toEqual([]);
});

test("the comment helper allows the first note and rejects a stale diff ID without writing", () => {
  const root = mkdtempSync(join(tmpdir(), "orca-review-note-test-"));
  const file = join(root, "working.orca-review.json");
  const script = resolve("orca/plugins/orca-review/comment.mts");
  const run = (diffId: string, ...args: string[]) => execFileSync(
    process.execPath, [script, file, diffId, ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  const add = (diffId: string, line: string) =>
    run(diffId, "src/review/format.ts", "new", line, "Agent finding");
  try {
    const original = readFileSync(demo, "utf8");
    writeFileSync(file, original);
    const base = readSnapshot(original);
    expect(() => add("a".repeat(64), "13")).toThrow("Diff ID changed");
    expect(readFileSync(file, "utf8")).toBe(original);
    expect(() => add(base.diffId, "200")).toThrow("not visible");
    expect(readFileSync(file, "utf8")).toBe(original);
    const note = JSON.parse(add(base.diffId, "13"));
    expect(note).toMatchObject({ author: "agent", side: "new", line: 13, body: "Agent finding" });
    const afterNote = readFileSync(file, "utf8");
    expect(readSnapshot(afterNote).comments).toEqual([note]);
    expect(() => run("a".repeat(64), "--reply-to", note.id, "Stale reply")).toThrow("Diff ID changed");
    expect(() => run(base.diffId, "--reply-to", "missing", "Orphan reply")).toThrow("Thread not found");
    expect(readFileSync(file, "utf8")).toBe(afterNote);
    const reply = JSON.parse(run(base.diffId, "--reply-to", note.id, "Agent reply"));
    expect(reply).toMatchObject({ author: "agent", side: "new", line: 13, replyTo: note.id, body: "Agent reply" });
    expect(readSnapshot(readFileSync(file, "utf8")).comments).toEqual([note, reply]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("captures staged and unstaged snapshots from a real temporary Git worktree", () => {
  const area = mkdtempSync(join(tmpdir(), "orca-review-test-"));
  const root = join(area, "checkout");
  const home = join(area, "home");
  const capture = resolve("orca/plugins/orca-review/capture.mts");
  const env = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, env, encoding: "utf8" });
  const snapshot = (...args: string[]) => {
    const path = execFileSync(process.execPath, [capture, ...args], { cwd: root, env, encoding: "utf8" }).trim();
    return readSnapshot(readFileSync(path, "utf8"));
  };
  try {
    mkdirSync(root);
    mkdirSync(home);
    git("init", "-q");
    writeFileSync(join(root, "spaced name"), "base\n");
    git("add", ".");
    git("-c", "user.name=Review Test", "-c", "user.email=review@example.invalid", "commit", "-qm", "init");
    expect(snapshot().files).toEqual([]);

    git("mv", "spaced name", "new name");
    writeFileSync(join(root, "new name"), "working copy\n");
    writeFileSync(join(root, "untracked.txt"), "not in Git diff\n");
    const staged = snapshot("--staged");
    const unstaged = snapshot();

    expect(staged.files).toMatchObject([{ oldPath: "spaced name", path: "new name", status: "R100" }]);
    expect(unstaged.files).toMatchObject([{ path: "new name", status: "M" }]);
    expect(diffRows(unstaged.files[0].patch)).toContainEqual({ kind: "added", newLine: 1, text: "working copy" });
    expect(staged.diffId).not.toBe(unstaged.diffId);

    writeFileSync(join(root, "new name"), "newer edit\n");
    expect(snapshot().diffId).not.toBe(unstaged.diffId);
    expect(unstaged.files[0].patch).not.toContain("newer edit");
  } finally {
    rmSync(area, { recursive: true, force: true });
  }
});
