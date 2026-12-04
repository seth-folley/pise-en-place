import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";
import { readSnapshot, sameDiff } from "../orca/plugins/orca-review/review-format.mts";
import { publishWorktreeSnapshot, resolveWorktree, savedReviewDirectories } from "../orca/plugins/orca-review/worktree-storage.mts";
import { pinnedSnapshot } from "./fixtures/pr-assist.ts";

const script = resolve("orca/plugins/orca-review/capture.mts");
const demo = resolve("orca/plugins/orca-review/examples/demo.orca-review.json");

function command(cwd: string, program: string, args: string[], env = process.env) {
  return execFileSync(program, args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function fixture() {
  const area = realpathSync(mkdtempSync(join(tmpdir(), "orca-review-revisions-")));
  const home = join(area, "home");
  const root = join(area, "checkout");
  mkdirSync(home);
  mkdirSync(root);
  const cliEnv = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  const git = (...args: string[]) => command(root, "git", args, cliEnv).trim();
  const put = (path: string, contents: string) => writeFileSync(join(root, path), contents);
  function commit(msg: string) {
    git("add", ".");
    git("-c", "user.name=Review Test", "-c", "user.email=review@example.invalid", "commit", "-qm", msg);
    return git("rev-parse", "HEAD");
  }
  git("init", "-q", "-b", "main");
  put("review.txt", "common\n");
  const mergeBase = commit("common");
  git("switch", "-qc", "feature");
  put("review.txt", "published feature\n");
  const head = commit("feature");
  git("switch", "-q", "main");
  put("only-base.txt", "base-side work\n");
  const base = commit("later base tip");
  const cleanup = () => rmSync(area, { recursive: true, force: true });
  return { area, home, root, cliEnv, git, put, commit, base, head, mergeBase, cleanup };
}

function capture(cwd: string, args: string[], env: NodeJS.ProcessEnv) {
  const path = command(cwd, process.execPath, [script, ...args], env).trim();
  return { path, snapshot: readSnapshot(readFileSync(path, "utf8")) };
}

test("branch capture compares the merge base to local HEAD, excluding base-only and dirty edits", () => {
  const env = fixture();
  try {
    env.git("switch", "-q", "feature");
    env.put("review.txt", "local commit\n");
    const localHead = env.commit("ahead of published head");
    env.put("review.txt", "staged work\n");
    env.git("add", "review.txt");
    env.put("review.txt", "working copy\n");
    const { path, snapshot } = capture(env.root, ["--base", "main"], env.cliEnv);
    expect(path).toMatch(/\/branch-[a-f0-9]{8}\.orca-review\.json$/);
    expect(snapshot).toMatchObject({
      scope: "branch", revision: { base: env.base, head: localHead, mergeBase: env.mergeBase },
      files: [{ path: "review.txt" }], comments: [],
    });
    expect(snapshot.files[0].patch).toContain("-common\n+local commit\n");
    expect(env.git("status", "--short")).toBe("MM review.txt");
    expect(env.git("branch", "--show-current")).toBe("feature");
    expect(() => capture(env.root, ["--base", "missing"], env.cliEnv)).toThrow("to a local commit");
    expect(() => capture(env.root, ["--staged", "--base", "main"], env.cliEnv)).toThrow("Usage:");
    expect(sameDiff(snapshot, { ...snapshot, revision: { ...snapshot.revision!, base: env.mergeBase } })).toBe(false);
  } finally {
    env.cleanup();
  }
});

test("PR capture fetches the pinned commits without updating the checkout, tracking refs, or FETCH_HEAD", () => {
  const env = fixture();
  try {
    const clone = join(env.area, "clone");
    env.git("clone", "--no-local", "--quiet", "--single-branch", "--branch", "main", env.root, clone);
    const git = (...args: string[]) => command(clone, "git", args, env.cliEnv).trim();
    const url = "https://github.com/example/sample.git";
    git("remote", "set-url", "origin", url);
    git("config", `url.file://${env.root}.insteadOf`, url);
    writeFileSync(join(clone, ".git", "FETCH_HEAD"), "original\n");
    writeFileSync(join(clone, "review.txt"), "staged\n");
    git("add", "review.txt");
    writeFileSync(join(clone, "review.txt"), "dirty\n");
    const refs = git("show-ref");
    expect(() => git("cat-file", "-t", env.head)).toThrow();

    const bin = join(env.area, "bin");
    mkdirSync(bin);
    writeFileSync(join(bin, "gh"), `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.join(' ') === 'repo view --json nameWithOwner --jq .nameWithOwner') console.log('example/sample');
else if (args.join(' ') === 'api --hostname github.com --method GET repos/example/sample/pulls/9 --jq {base: .base.sha, head: .head.sha}') console.log(process.env.TEST_PR);
else throw new Error('Unexpected gh invocation: ' + args);
`, { mode: 0o700 });
    const cliEnv = { ...env.cliEnv, PATH: `${bin}:${process.env.PATH}`, TEST_PR: JSON.stringify({ base: env.base, head: env.head }) };
    const pr = "https://github.com/example/sample/pull/9";
    expect(() => capture(clone, ["--pr", "https://github.com/other/repo/pull/9"], cliEnv)).toThrow("fetch remote for other/repo");
    const { path, snapshot } = capture(clone, ["--pr", "9"], cliEnv);
    expect(path).toMatch(/\/pr-[a-f0-9]{8}\.orca-review\.json$/);
    expect(snapshot).toMatchObject({ scope: "pr", revision: { base: env.base, head: env.head, mergeBase: env.mergeBase, pr } });
    expect(snapshot.files.map(({ path }) => path)).toEqual(["review.txt"]);
    expect(snapshot.files[0].patch).toContain("-common\n+published feature\n");
    expect(capture(clone, ["--pr", pr], cliEnv).snapshot.diffId).toBe(snapshot.diffId);
    expect(git("show-ref")).toBe(refs);
    expect(git("status", "--short")).toBe("MM review.txt");
    expect(git("rev-parse", "HEAD")).toBe(env.base);
    expect(readFileSync(join(clone, ".git", "FETCH_HEAD"), "utf8")).toBe("original\n");
  } finally {
    env.cleanup();
  }
});

const storageRoot = (home: string) => join(home, ".local", "share", "orca-review", "worktrees");

const pinnedPr = "https://github.com/example/sample/pull/9";
const pinnedArgs = (base: string, head: string, pr = pinnedPr) => ["--no-fetch", "--pinned-pr", pr, base, head];

test("pinned no-fetch capture uses supplied revisions, never queries GitHub, and returns an unpublished snapshot", () => {
  const env = fixture();
  try {
    env.git("remote", "add", "origin", "https://github.com/example/sample.git");
    const bin = join(env.area, "bin"), ghLog = join(env.area, "gh-called");
    mkdirSync(bin);
    writeFileSync(join(bin, "gh"), `#!${process.execPath}\nrequire('node:fs').writeFileSync(${JSON.stringify(ghLog)}, 'unexpected'); process.exit(1);`, { mode: 0o700 });
    const cliEnv = { ...env.cliEnv, PATH: `${bin}:${process.env.PATH}` };
    const { worktree, snapshot } = JSON.parse(command(env.root, process.execPath, [script, ...pinnedArgs(env.base, env.head)], cliEnv));
    expect(worktree.worktreePath).toBe(env.root);
    expect(readSnapshot(JSON.stringify(snapshot))).toMatchObject({
      scope: "pr", revision: { base: env.base, head: env.head, mergeBase: env.mergeBase, pr: pinnedPr },
      files: [{ path: "review.txt", patch: expect.stringContaining("-common\n+published feature\n") }], comments: [],
    });
    expect(env.git("rev-parse", "HEAD")).toBe(env.base);
    expect(existsSync(storageRoot(env.home))).toBe(false);
    expect(() => command(env.root, process.execPath, [script, ...pinnedArgs(env.base, env.head, "https://github.com/other/repo/pull/9")], cliEnv))
      .toThrow("fetch remote for other/repo");
    const missing = "f".repeat(40);
    expect(() => command(env.root, process.execPath, [script, ...pinnedArgs(env.base, missing)], cliEnv)).toThrow(`unavailable locally: ${missing}. No fetch was attempted.`);
    expect(existsSync(ghLog)).toBe(false);
    expect(existsSync(storageRoot(env.home))).toBe(false);
  } finally { env.cleanup(); }
});

test("pinned capture refuses missing partial-clone blobs without even a lazy fetch", () => {
  const env = fixture();
  try {
    env.git("config", "uploadpack.allowFilter", "true");
    env.git("config", "uploadpack.allowAnySHA1InWant", "true");
    const clone = join(env.area, "partial"), localUrl = `file://${env.root}`, githubUrl = "https://github.com/example/sample.git";
    env.git("clone", "--quiet", "--filter=blob:none", "--no-checkout", localUrl, clone);
    const git = (...args: string[]) => command(clone, "git", args, env.cliEnv).trim();
    git("remote", "set-url", "origin", githubUrl);
    git("config", `url.${localUrl}.insteadOf`, githubUrl);
    const blob = env.git("rev-parse", `${env.head}:review.txt`);
    expect(git("--no-lazy-fetch", "cat-file", "-t", env.head)).toBe("commit");
    expect(() => git("--no-lazy-fetch", "cat-file", "-t", blob)).toThrow();
    const trace = join(env.area, "capture.trace");
    expect(() => command(clone, process.execPath, [script, ...pinnedArgs(env.base, env.head)], { ...env.cliEnv, GIT_TRACE2_EVENT: trace }))
      .toThrow("Could not read the pinned diff with lazy fetching disabled");
    expect(() => git("--no-lazy-fetch", "cat-file", "-t", blob)).toThrow();
    const events = readFileSync(trace, "utf8").trim().split("\n").map(line => JSON.parse(line));
    const starts = events.filter(event => event.event === "start");
    expect(starts.length).toBeGreaterThan(4);
    expect(starts.every(event => event.argv.includes("--no-lazy-fetch"))).toBe(true);
    expect(events.some(event => event.argv?.includes("fetch"))).toBe(false);
    expect(existsSync(storageRoot(env.home))).toBe(false);
    // Positive control: this promisor can actually supply the missing blob.
    expect(git("cat-file", "-t", blob)).toBe("blob");
  } finally { env.cleanup(); }
});

test("all captures use the branch's own ignored tmp tree, including linked worktrees and nested cwd", () => {
  const env = fixture();
  try {
    env.put(".gitignore", "tmp/\n.tmp/\n");
    env.commit("ignore scratch directories");
    const linked = join(env.area, "Linked worktree");
    env.git("worktree", "add", "--quiet", "--detach", linked);
    const worktree = resolveWorktree(linked);
    const snapshot = pinnedSnapshot();
    const first = publishWorktreeSnapshot(worktree, snapshot)!;
    const directory = join(linked, "tmp", "orca-review");
    const nested = join(linked, "tmp", "nested");
    mkdirSync(nested);
    const second = capture(nested, [], env.cliEnv).path;
    const { snapshotPath: third, worktreeRoot } = JSON.parse(command(nested, process.execPath, [script, "--placement-json", "--staged"], env.cliEnv));
    expect([first, second, third].map(path => dirname(path))).toEqual([directory, directory, directory]);
    expect(new Set([first, second, third]).size).toBe(3);
    expect(worktreeRoot).toBe(linked);
    expect(statSync(directory).mode & 0o777).toBe(0o700);
    expect(statSync(first).mode & 0o777).toBe(0o600);
    expect(readSnapshot(readFileSync(first, "utf8"))).toEqual(snapshot);
    expect(savedReviewDirectories(worktree, env.home)).toEqual([directory]);
    expect(command(linked, "git", ["status", "--porcelain", "--untracked-files=all"], env.cliEnv)).toBe("");
    expect(existsSync(join(env.root, "tmp"))).toBe(false);
    expect(existsSync(storageRoot(env.home))).toBe(false);
  } finally { env.cleanup(); }
});

test("worktree storage skips unsafe paths and files not ignored by Git, then uses the safe .tmp fallback", () => {
  const env = fixture();
  try {
    const worktree = resolveWorktree(env.root), snapshot = pinnedSnapshot();
    env.put(".gitignore", "!/tmp/\n!/.tmp/\n");
    expect(publishWorktreeSnapshot(worktree, snapshot)).toBeUndefined();
    expect(existsSync(join(env.root, "tmp"))).toBe(false);
    expect(existsSync(join(env.root, ".tmp"))).toBe(false);

    // A rule that ignores only the final file would expose the temporary file.
    env.put(".gitignore", "!/tmp/\n/.tmp/\n/tmp/orca-review/*.orca-review.json\n!/tmp/orca-review/.review-*.tmp\n");
    expect(dirname(publishWorktreeSnapshot(worktree, snapshot)!)).toBe(join(env.root, ".tmp", "orca-review"));
    expect(existsSync(join(env.root, "tmp"))).toBe(false);

    symlinkSync(env.home, join(env.root, "tmp"), "dir");
    env.put(".gitignore", "/tmp/\n/.tmp/\n");
    expect(dirname(publishWorktreeSnapshot(worktree, snapshot)!)).toBe(join(env.root, ".tmp", "orca-review"));
    expect(existsSync(join(env.home, "orca-review"))).toBe(false);
  } finally { env.cleanup(); }
});

test("capture groups files by canonical checkout, leaves a tracked .tmp unchanged, and needs no ignore rule", () => {
  const env = fixture();
  try {
    mkdirSync(join(env.root, ".tmp", "orca-review"), { recursive: true });
    env.put(".tmp/orca-review/tracked.txt", "keep me\n");
    env.commit("track a .tmp file");
    expect(() => env.git("check-ignore", ".tmp/orca-review/unstaged-1234abcd.orca-review.json")).toThrow();
    env.put("review.txt", "staged\n");
    env.git("add", "review.txt");
    env.put("review.txt", "unstaged\n");
    env.put("untracked.txt", "untracked\n");
    const status = env.git("status", "--porcelain=v1", "--untracked-files=all");
    const alias = join(env.area, "alias");
    symlinkSync(env.root, alias, "dir");
    const unstaged = capture(join(alias, ".tmp"), [], env.cliEnv);
    const staged = capture(env.root, ["--staged"], env.cliEnv);
    const repeat = capture(env.root, [], env.cliEnv);
    const directory = dirname(unstaged.path);
    const fallback = JSON.parse(command(env.root, process.execPath, [script, "--placement-json"], env.cliEnv));
    expect(fallback).toEqual({ snapshotPath: expect.any(String) });
    expect(dirname(fallback.snapshotPath)).toBe(directory);
    expect(dirname(directory)).toBe(storageRoot(env.home));
    const hash = createHash("sha256").update(env.root).digest("hex").slice(0, 16);
    expect(basename(directory)).toBe(`checkout-${hash}`);
    expect([staged, repeat].map(({ path }) => dirname(path))).toEqual([directory, directory]);
    expect(repeat.path).not.toBe(unstaged.path);
    expect(repeat.snapshot.diffId).toBe(unstaged.snapshot.diffId);
    expect(unstaged.snapshot.files.map(({ path }) => path)).toEqual(["review.txt"]);
    expect(unstaged.snapshot.files[0].patch).toContain("-staged\n+unstaged\n");
    expect(staged.snapshot.files[0].patch).toContain("-common\n+staged\n");
    expect(env.git("status", "--porcelain=v1", "--untracked-files=all")).toBe(status);
    expect(readFileSync(join(env.root, ".tmp/orca-review/tracked.txt"), "utf8")).toBe("keep me\n");

    const metadata = join(directory, "worktree.json");
    expect(JSON.parse(readFileSync(metadata, "utf8"))).toEqual({
      version: 1, worktreePath: env.root, gitCommonDir: join(env.root, ".git"), gitCommonDirId: expect.stringMatching(/^\d+:\d+:-?\d+$/),
    });
    for (const path of [join(env.home, ".local/share/orca-review"), storageRoot(env.home), directory]) {
      expect(statSync(path).mode & 0o777).toBe(0o700);
    }
    for (const path of [metadata, unstaged.path, staged.path]) expect(statSync(path).mode & 0o777).toBe(0o600);
  } finally {
    env.cleanup();
  }
});

test("same-named linked worktrees isolate reviews and manual removal affects only one directory", () => {
  const env = fixture();
  try {
    const sibling = (parent: string) => {
      mkdirSync(join(env.area, parent));
      return join(env.area, parent, "Feature with spaces");
    };
    const first = sibling("one");
    const second = sibling("two");
    env.git("worktree", "add", "--quiet", "--detach", first);
    env.git("worktree", "add", "--quiet", "--detach", second);
    const left = capture(first, [], env.cliEnv);
    const right = capture(second, [], env.cliEnv);
    const [leftDir, rightDir] = [dirname(left.path), dirname(right.path)];
    expect(leftDir).not.toBe(rightDir);
    for (const [checkout, directory] of [[first, leftDir], [second, rightDir]]) {
      expect(basename(directory)).toMatch(/^Feature-with-spaces-[a-f0-9]{16}$/);
      expect(JSON.parse(readFileSync(join(directory, "worktree.json"), "utf8"))).toMatchObject({
        worktreePath: checkout, gitCommonDir: join(env.root, ".git"),
      });
    }

    env.git("worktree", "remove", first);
    expect(existsSync(left.path)).toBe(true);
    rmSync(leftDir, { recursive: true });
    expect(existsSync(leftDir)).toBe(false);
    expect(existsSync(right.path)).toBe(true);
    expect(dirname(capture(second, [], env.cliEnv).path)).toBe(rightDir);
  } finally {
    env.cleanup();
  }
});

test.each(["ancestor", "worktree directory", "metadata"] as const)("capture rejects a symlink at the storage %s", (kind) => {
  const env = fixture();
  try {
    const target = join(env.area, "target");
    mkdirSync(target);
    if (kind === "ancestor") {
      symlinkSync(target, join(env.home, ".local"), "dir");
    } else {
      const { path } = capture(env.root, [], env.cliEnv);
      const directory = dirname(path);
      if (kind === "worktree directory") {
        rmSync(directory, { recursive: true });
        symlinkSync(target, directory, "dir");
      } else {
        const metadata = join(directory, "worktree.json");
        const otherFile = join(target, "other.json");
        writeFileSync(otherFile, readFileSync(metadata), { mode: 0o600 });
        rmSync(metadata);
        symlinkSync(otherFile, metadata, "file");
      }
    }
    expect(() => capture(env.root, [], env.cliEnv)).toThrow(/not a real directory|ELOOP/);
    expect(existsSync(join(target, "share"))).toBe(false);
    expect(existsSync(join(target, "worktree.json"))).toBe(false);
  } finally {
    env.cleanup();
  }
});

test("capture refuses a home in the checkout, mismatched metadata, and non-private storage", () => {
  const env = fixture();
  try {
    expect(() => capture(env.root, [], { ...env.cliEnv, HOME: env.root })).toThrow("outside the Git worktree");
    expect(existsSync(join(env.root, ".local"))).toBe(false);

    const { path } = capture(env.root, [], env.cliEnv);
    const directory = dirname(path);
    const metadata = join(directory, "worktree.json");
    const original = JSON.parse(readFileSync(metadata, "utf8"));
    const mismatched = JSON.stringify({ ...original, gitCommonDir: env.area });
    writeFileSync(metadata, mismatched);
    expect(() => capture(env.root, [], env.cliEnv)).toThrow("does not match this Git worktree");
    expect(readFileSync(metadata, "utf8")).toBe(mismatched);
    rmSync(metadata);
    expect(() => capture(env.root, [], env.cliEnv)).toThrow("does not match this Git worktree");
    expect(existsSync(metadata)).toBe(false);
    chmodSync(directory, 0o755);
    expect(() => capture(env.root, [], env.cliEnv)).toThrow("unsafe ownership or permissions");
  } finally {
    env.cleanup();
  }
});

test("a replacement Git repository at the same path cannot inherit the old review folder", () => {
  const env = fixture();
  try {
    const { path } = capture(env.root, [], env.cliEnv);
    const metadata = join(dirname(path), "worktree.json");
    const original = readFileSync(metadata, "utf8");
    renameSync(join(env.root, ".git"), join(env.area, "old-git"));
    env.git("init", "-q");
    expect(() => capture(env.root, [], env.cliEnv)).toThrow("does not match this Git worktree");
    expect(readFileSync(metadata, "utf8")).toBe(original);
  } finally {
    env.cleanup();
  }
});

test("requires pinned revisions for new scopes and rejects PR metadata on other scopes", () => {
  const legacy = readSnapshot(readFileSync(demo, "utf8"));
  const revision = { base: "1".repeat(40), head: "2".repeat(40), mergeBase: "3".repeat(40) };
  expect(() => readSnapshot(JSON.stringify({ ...legacy, scope: "branch" }))).toThrow("Invalid revision");
  expect(() => readSnapshot(JSON.stringify({ ...legacy, revision }))).toThrow("Invalid revision");
  expect(() => readSnapshot(JSON.stringify({ ...legacy, scope: "pr", revision }))).toThrow("Invalid revision");
});
