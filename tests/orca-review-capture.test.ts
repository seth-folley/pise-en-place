import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { readSnapshot, sameDiff } from "../orca/plugins/orca-review/review-format.mts";

const script = resolve("orca/plugins/orca-review/capture.mts");
const demo = resolve("orca/plugins/orca-review/examples/demo.orca-review.json");

function command(cwd: string, program: string, args: string[], env = process.env) {
  return execFileSync(program, args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "orca-review-revisions-"));
  const git = (...args: string[]) => command(root, "git", args).trim();
  const put = (path: string, contents: string) => writeFileSync(join(root, path), contents);
  function commit(msg: string) {
    git("add", ".");
    git("-c", "user.name=Review Test", "-c", "user.email=review@example.invalid", "commit", "-qm", msg);
    return git("rev-parse", "HEAD");
  }
  git("init", "-q", "-b", "main");
  put(".gitignore", ".tmp/\n");
  put("review.txt", "common\n");
  const mergeBase = commit("common");
  git("switch", "-qc", "feature");
  put("review.txt", "published feature\n");
  const head = commit("feature");
  git("switch", "-q", "main");
  put("only-base.txt", "base-side work\n");
  const base = commit("later base tip");
  const cleanup = () => rmSync(root, { recursive: true, force: true });
  return { root, git, put, commit, base, head, mergeBase, cleanup };
}

function capture(cwd: string, args: string[], env = process.env) {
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
    const { path, snapshot } = capture(env.root, ["--base", "main"]);
    expect(path).toMatch(/\/branch-[a-f0-9]{8}\.orca-review\.json$/);
    expect(snapshot).toMatchObject({
      scope: "branch", revision: { base: env.base, head: localHead, mergeBase: env.mergeBase },
      files: [{ path: "review.txt" }], comments: [],
    });
    expect(snapshot.files[0].patch).toContain("-common\n+local commit\n");
    expect(env.git("status", "--short")).toBe("MM review.txt");
    expect(env.git("branch", "--show-current")).toBe("feature");
    expect(() => capture(env.root, ["--base", "missing"])).toThrow("to a local commit");
    expect(() => capture(env.root, ["--staged", "--base", "main"])).toThrow("Usage:");
    expect(sameDiff(snapshot, { ...snapshot, revision: { ...snapshot.revision!, base: env.mergeBase } })).toBe(false);
  } finally {
    env.cleanup();
  }
});

test("PR capture fetches the pinned commits without updating the checkout, tracking refs, or FETCH_HEAD", () => {
  const env = fixture();
  try {
    const clone = join(env.root, ".tmp", "clone");
    mkdirSync(join(env.root, ".tmp"), { recursive: true });
    env.git("clone", "--no-local", "--quiet", "--single-branch", "--branch", "main", env.root, clone);
    const git = (...args: string[]) => command(clone, "git", args).trim();
    const url = "https://github.com/example/sample.git";
    git("remote", "set-url", "origin", url);
    git("config", `url.file://${env.root}.insteadOf`, url);
    writeFileSync(join(clone, ".git", "FETCH_HEAD"), "original\n");
    writeFileSync(join(clone, "review.txt"), "staged\n");
    git("add", "review.txt");
    writeFileSync(join(clone, "review.txt"), "dirty\n");
    const refs = git("show-ref");
    expect(() => git("cat-file", "-t", env.head)).toThrow();

    const bin = join(env.root, ".tmp", "bin");
    mkdirSync(bin);
    writeFileSync(join(bin, "gh"), `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.join(' ') === 'repo view --json nameWithOwner --jq .nameWithOwner') console.log('example/sample');
else if (args.join(' ') === 'api --hostname github.com --method GET repos/example/sample/pulls/9 --jq {base: .base.sha, head: .head.sha}') console.log(process.env.TEST_PR);
else throw new Error('Unexpected gh invocation: ' + args);
`, { mode: 0o700 });
    const cliEnv = { ...process.env, PATH: `${bin}:${process.env.PATH}`, TEST_PR: JSON.stringify({ base: env.base, head: env.head }) };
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

test("requires pinned revisions for new scopes and rejects PR metadata on other scopes", () => {
  const legacy = readSnapshot(readFileSync(demo, "utf8"));
  const revision = { base: "1".repeat(40), head: "2".repeat(40), mergeBase: "3".repeat(40) };
  expect(() => readSnapshot(JSON.stringify({ ...legacy, scope: "branch" }))).toThrow("Invalid revision");
  expect(() => readSnapshot(JSON.stringify({ ...legacy, revision }))).toThrow("Invalid revision");
  expect(() => readSnapshot(JSON.stringify({ ...legacy, scope: "pr", revision }))).toThrow("Invalid revision");
});
