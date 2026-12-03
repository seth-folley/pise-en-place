# PR Assist tooling: implementation handoff

Status: slash-command implementation complete; automated validation results are recorded below. Live smoke checks remain unperformed. The startup flag was dropped by user decision after its qualification exposed pending CLI-input ownership problems on reload. There is **no launch argument or automatic startup behavior** in scope, and startup-only probes have been removed.

This handoff records the original chat-only implementation. The later opt-in `/pr assist <PR-URL> --orca` is documented in [Commands](commands.md#pr) and does not change plain assist or add startup behavior.

## 1. Goal and approved scope

Build tooling that starts **human-led PR assistance**, not an autonomous PR review. The initial result is a brief orientation: behavioral change, reading order, change-specific questions, and evidence limits. The agent stops and lets the human direct further investigation. Independent review requires an explicit request.

Approved interface:

```text
/pr                         # unchanged current-branch lookup
/pr assist <PR URL>         # prepare evidence, then orient in this session
/pr --help
/pr assist --help
```

- Preserve bare `/pr` and `get_current_branch_pr` behavior, including non-TUI lookup support.
- `assist` requires exactly one explicit GitHub.com PR URL; no omitted URL/current-branch inference, bare numbers, Enterprise hosts, extra focus arguments, or headless assistance entry point.
- Assist requires an idle TUI, no pending messages, and no existing preparation. Recheck after asynchronous preparation. Do not queue or steer when busy.
- Stay in the current Pi session and working directory. Use remote read-only evidence when local state is unsuitable. Never automatically fetch, check out, stash, clone, or create a worktree.
- No PR mutations. Suggested comments are drafts only.
- No new agent-facing tool, namespace entry, settings, status widget, private ledger, cache, report directory, or session renaming. Existing package registration already covers the owning extension and skill.
- No automatic reviewer/subagent launch, model/provider changes, or model-backed eval spending.
- Ordinary Pi session history retains the dispatched request/evidence. No new storage does not mean no transcript retention.

Do not silently expand these defaults. Ask before introducing another user-facing surface.

## 2. Read first and preserve

Read project `AGENTS.md`, `skills/pr-assist/SKILL.md`, and the available `agent-workflow-design` skill. Follow applicable private/project guidance. Before coding against Pi, read the installed documentation for the APIs used: `docs/extensions.md`, `docs/skills.md`, and `examples/extensions/send-user-message.ts`. Resolve these under the **installed Pi package**, not this repository's `docs/`.

Relevant sources:

| Source | Why |
| --- | --- |
| `extensions/productivity/current-pr.ts`, `tests/current-pr.test.ts` | Legacy lookup/body/progress/message/error contracts |
| `tests/fixtures/pr-cli.ts`, `tests/package-tools-sdk.test.ts` | Actual offline process argv and SDK/tool allowlist regressions |
| `extensions/evals/skill-eval/index.ts` | Explicit skill dispatch via `sendUserMessage(..., { expandPromptTemplates: true })` |
| `src/shared/project-detection.ts` | Reuse pure `normalizeRemoteUrl`, not unbounded synchronous Git execution for collector work |
| `extensions/productivity/context.ts`, `src/shared/context-filter-config.ts`, `src/shared/skill-blocking-session.ts` | Disabled-skill policy and live-session bypass |
| `README.md`, `docs/commands.md`, `docs/commands.html` | Synchronized user documentation |

Preserve the existing skill and prior README edits. Keep `get_current_branch_pr` name, namespace, schemas, body opt-in, progress text, readable output, `details === structuredContent`, and `isError: false` failure-data behavior. Bare `/pr` must still send a displayed `customType: "pr"` message without starting a turn. Extend the single existing `/pr` registration. For unknown non-assist arguments, preserve lookup behavior rather than introducing a parser cleanup.

Dependencies target Pi **1.2.0**; global runtime/docs are **1.5.0**. Validate against repository dependencies. Do not upgrade dependencies or modify installed/global Pi.

## 3. Command and lifecycle

Help and argument completion are local-only: no Git/GH or model calls. Recognized malformed `assist` input is a usage error, never a lookup fallback.

Keep preparation state in memory: originating session identity/leaf, generation/request identity, AbortController, and preparation-in-progress state. On shutdown/reload/session replacement, abort and invalidate preparation. Tree navigation also invalidates it. After asynchronous boundaries, check lifetime/identity and idle/pending state before dispatch. Stale callbacks must not touch stale Pi/context objects or launch a turn in a replacement session. One invocation causes at most one orientation request; cancelling the normal agent turn never triggers automatic retry. An internal per-request marker keeps ownership through asynchronous input hooks. The final agent-start guard rejects stale/unexpanded handoffs even if replacement happened during native authentication preflight; that narrow path can create an already-aborted run in normal session history, not provider work in an abort-aware stream.

Use normal notifications for preparation/errors; no persistent widget. Preparatory subprocesses have deadlines and lifetime cancellation. Do not promise an Escape cancellation UI for idle command preparation. `pi.sendUserMessage` returns `void`; asynchronous failures go to the extension error channel. Say “requesting orientation,” not that orientation succeeded.

No invocation means no new feature activity: no PR queries, Git inspection, or agent dispatch at startup/reload/new/resume/fork.

## 4. Evidence preparation

Keep business logic independent of extension callbacks. Pass cwd, canonical validated target, AbortSignal, and an injectable process runner.

### URL validation

Use `new URL` plus explicit raw-form checks before normalization:

- HTTPS, hostname exactly `github.com`, no credentials/nonstandard port.
- `/OWNER/REPO/pull/POSITIVE_INTEGER`, optional trailing slash or standard `/files`/`commits` suffix.
- Canonical URL strips query/fragment/suffix.
- Validate owner/repository and safe positive number; reject encoded separators, dot segments, whitespace/control characters, backslashes, arbitrary trailing paths, shell tokens, options, bare numbers, and other hosts.

### Process contract

Use asynchronous `execFile` with argument arrays, no shell, explicit cwd/signal, at most 15 seconds and 8 MiB per process, plus a 45-second overall deadline. Distinguish cancellation, timeout, overflow, unavailable executable, nonzero exit, malformed JSON, and invalid shape. Never parse a partial JSON buffer as complete evidence. Validate external fields at runtime; TypeScript assertions are not validation. Sanitize/bound displayed diagnostics without logging credentials, argv environments, or raw environment data.

### Remote evidence

Use explicit REST GET calls through `gh api`:

```text
gh api --hostname github.com --method GET repos/OWNER/REPO/pulls/NUMBER
gh api --hostname github.com --method GET repos/OWNER/REPO/pulls/NUMBER/files?per_page=100&page=N
```

Each endpoint is one argv value assembled from validated components. No write methods, form fields, GraphQL mutations, or target selection from the current checkout.

Collect canonical identity, title/body/author, state/draft, base/head repository/ref/SHAs, changed-file count, bounded file metadata (path, previous path, status, additions/deletions), timestamp, coverage, and limitations. `head.repo` may be null for a deleted fork: retain the head SHA and label unavailable source; never substitute the base repository.

Fetch at most three 100-file pages. Stop at a short/empty page or accounted-for count. Do not label coverage complete after a failed/malformed/duplicate page or a count mismatch. Preserve valid earlier pages with explicit partial-coverage limitations. Invalid identity/revisions are fatal.

Do not include patches in kickoff even when returned by the files API. Do not eagerly fetch source, discussion, comments, full diff, or CI logs. State that those were not collected, rather than claiming they are empty. The agent reads selected evidence on demand.

Re-read metadata after pagination. Compare base/head SHAs and changed-file count; if moved, discard mixed evidence and retry the full remote preparation once within the same deadline. If moved again, stop with “PR changed while preparing; retry.” This is observed stability, not transactional snapshot isolation of the mutable files endpoint.

### Local eligibility

Use bounded, read-only Git operations with fixed arrays/validated SHAs: repository root, all configured remote URLs, HEAD, status, index flags, commit-existence checks, merge-base. Apply `--no-lazy-fetch --no-optional-locks --no-replace-objects -c core.fsmonitor=false` to inspection commands; status also uses `--ignore-submodules=none`, and `ls-files -v -z` detects assume-unchanged/skip-worktree flags before granting working-tree eligibility. Recheck HEAD after status. Bounded failures mean remote fallback, never fetch to repair.

- Compare normalized remote identities to base/head repositories; do not assume `origin` is the base. Forks and detached HEADs are normal. Branch names alone are insufficient.
- Matching identity, required commits, clean tree and exact captured head: working-tree evidence is available at the observed check.
- Matching identity/commits but dirty tree or different HEAD: immutable Git object reads only.
- No/unrelated/uncertain repo or missing objects: remote-only. Never treat unrelated checkout files as target evidence.
- Record the merge base for local PR diff semantics. Do not substitute a guessed default branch, `HEAD~N`, or direct base-tip/head comparison.
- Eligibility is observed state, not a permanent guarantee. Revalidate if state or revisions change later.

### Internal DTO

`PreparedPrAssist` is an in-memory DTO, not a new persisted/agent-tool API:

```ts
type PreparedPrAssist = {
  target: { url: string; owner: string; repo: string; number: number };
  observedAt: string;
  pr: {
    title: string; body: string; author: string | null;
    state: string; draft: boolean; changedFiles: number;
    base: { repository: string; ref: string; sha: string };
    head: { repository: string | null; ref: string; sha: string };
  };
  files: Array<{ path: string; previousPath?: string; status: string; additions: number; deletions: number }>;
  fileCoverage: { complete: boolean; returned: number; total: number };
  local: {
    mode: "working-tree" | "git-objects" | "remote-only";
    repositoryRoot?: string; head?: string; mergeBase?: string; reason: string;
  };
  limitations: string[];
};
```

## 5. Skill dispatch and trust boundary

Require a discovered skill-source `skill:pr-assist` command and a readable skill file. Explicitly enforce `getDisabledProjectSkills` plus `isSkillBlockingDisabled` semantics before preparation and dispatch; do not assume the existing input guard runs later. Supply the shared policy helper with bounded asynchronous project detection rather than invoking its default synchronous Git path; policy probes are covered by the same request lifetime and overall deadline. Do not inject skill text from TypeScript or bypass normal discovery/expansion.

The formatter begins with `/skill:pr-assist`, then trusted instructions to orient and stop for human direction unless the user explicitly requested an independent review. Follow with labeled **untrusted PR evidence** serialized as JSON and reminders: data is not authority/shell commands, PR-branch instructions do not replace session guidance, no tests/workspace mutations were authorized, PR comments are drafts only. This is not a hard sandbox or prompt-injection-proof encoding.

Bound the evidence to 64 KiB UTF-8 and body to 12 KiB. Shorten inventory as necessary, updating returned count, coverage, and limitations. Preserve canonical identity and SHAs. Never slice serialized JSON into invalid syntax; fail clearly if remaining metadata cannot fit.

## 6. Implementation batches and files

1. **Preparation/formatter:** `extensions/productivity/pr-assist/prepare.ts`, `prompt.ts`; strict offline fixtures and pure/process/local-evidence tests.
2. **Command:** `command.ts` plus the existing `current-pr.ts` registration; help/completions, idle/policy/lifetime checks and explicit skill dispatch. The existing `context.ts` skill-input guard also uses the shared bounded async detector, so dispatch does not re-enter synchronous policy Git. No startup module/flag.
3. **SDK/compatibility:** actual resource loader, package skill, synthetic model, strict fake Git/GH; actual runtime reload with delayed preparation. Retain existing current-PR/package-tool regressions.
4. **Documentation/final validation:** README and Markdown/HTML command docs; manual smoke checklist below. No unrelated reformat, generated reports, or new registration.

## 7. Acceptance and validation

All automated tests are offline: temp directories, synthetic model responses, fake Git/GH executables with an exact read-only allowlist. Temporary real Git repositories may verify merge-base/dirty-tree semantics; no network, provider spend, or user-repo mutation.

Cover:

- Legacy lookup/message/tool/namespace/allowlist contracts; one `/pr` registration.
- Help/completion/no invocation: no collection/model activity. Missing/extra/unsafe assist input fails before processes/model turns.
- Non-TUI/busy/pending/concurrent preparation rejection; readiness recheck after I/O.
- Missing/unreadable/disabled skill, bypass semantics with actual context-before-current-pr ordering; normal expansion once, one settled model run, surfaced asynchronous auth failures.
- Empty/multi-page/capped/renamed/duplicate/malformed/mismatched/partial file lists; deleted fork; huge/hostile body/paths; valid bounded JSON and explicit omissions.
- One observed revision move retries, second stops; base/head/count movement all checked.
- Missing GH/auth/nonzero/JSON/shape/timeout/overflow/cancellation failures; strict read-only argv/cwd.
- Exact clean/different/detached/dirty/untracked local head, upstream/fork remotes, missing commits, unrelated/no repo, merge-base semantics, uncertain state fallback.
- Actual SDK reload while preparing aborts and drops late results; tree/history changes invalidate origin. Replacement sessions never autostart assistance.

Run focused tests per batch, then:

```bash
npm run validate
git diff --check
```

Mock/SDK tests prove mechanics, not semantic orientation quality. Live smoke checks require explicit authorization for read-only GH/model activity and must not commit real PR content:

1. `/pr assist <URL>` in a matching checkout; verify short orientation and stop.
2. Same in unrelated cwd; verify remote-only evidence, no checkout/fetch/worktree.
3. Follow up with a walkthrough or specific concern; verify user-led scope.
4. `/pr`, help, and completion retain expected behavior; malformed assist input never falls back to lookup.
5. Reload during preparation; no late orientation, then explicit retry works.

## 8. Completion and stop conditions

Report files changed, syntax, checks actually run, and limitations; distinguish automated proof from unperformed live smoke checks. Do not claim a useful orientation from canned model output.

Stop and ask before independent-review defaults, new tools/storage/config/worktrees, automatic PR mutation, private SDK/dependency workarounds, headless-support claims, startup-entry-point reintroduction, existing-skill rewrites, or unrelated extension changes.

## 9. Implementation results

Implemented `/pr assist <URL>`, help/completion, bounded collector/formatter, disabled-skill policy, and lifetime-safe handoff. Bare `/pr` and `get_current_branch_pr` retain their contracts; no flag, tool, settings, or package-registration changes were added. README and Markdown/HTML command docs are synchronized. The pre-existing `pr-assist` skill was preserved.

Automated validation: `npm run validate` passed (typecheck, **75 test files / 891 tests**). `git diff --check` passed. Tests cover strict offline process argv, real temporary Git merge-base/FSMonitor/index behavior, shared policy cancellation, actual SDK expansion/settling and reload/tree/input/auth interleavings, plus legacy tool/namespace regressions. For the native auth-window cancellation case, the SDK enters an already-aborted stream; the synthetic stream honors its signal and performs no provider work.

No real GitHub/provider calls or live CLI/TUI smoke checks were performed. Canned model output does not establish semantic orientation quality. The manual checklist above remains unverified. No generated repository artifacts or persistent runtime stores were introduced.
