# Command reference

This document lists the slash commands provided by `pise-en-place`. It does not include Pi's built-in commands or package tools invoked by the model. Run a command without required arguments, or with `--help` where supported, for inline guidance.

After changing or installing extensions, run Pi's built-in `/reload` command.

## Quick reference

| Command | Purpose |
| --- | --- |
| [`/safety`](#safety) | Show or toggle safety permission prompts for the current session |
| [`/usage`](#usage) | Usage ledger reports, Codex subscription limits, session tags, and skill-read reports |
| [`/skillz`](#skillz) | Import global skills and review/install pinned updates |
| [`/skill-review`](#skill-review) | Retain independent skill reviews and automatically consolidate them |
| [`/skill-eval`](#skill-eval) | Validate, run, and review skill evaluations |
| [`/subagents`](#subagents) | List retained child sessions created by the subagent tool |
| [`/team`](#team) | Join and manage an isolated coordination room |
| [`/todos`](#todos) | Manage the current session's todo list and widget |
| [`/context`](#context) | Inspect or configure context-file, skill, and private-guidance filtering |
| [`/pr`](#pr) | Show the current branch's PR or start human-led PR assistance |
| [`/orca-review`](#orca-review) | Open a pinned Git diff in local Orca Desktop |
| [`/jira-worktree`](#jira-worktree) | Create and open a Supacode worktree for a Jira item |
| [`/share-local`](#share-local) | Export the current session to local HTML |
| [`/md`](#md) | Render a Markdown file in the conversation |
| [`/roadmap`](#roadmap) | Delegate a focused `ROADMAP.md` update |
| [`/statusline`](#statusline) | Cycle the custom footer or trace context readings |
| [`/statusline-colors`](#statusline-colors) | Preview context-indicator colors |
| [`/response-time`](#response-time) | Toggle response-duration reporting |
| [`/pretty`](#pretty) | Show or toggle package-owned output formatters for this session |

## Safety

### `/safety`

`/safety` reports whether safety permission prompts are on. `/safety toggle` or **Alt+Shift+S** switches them off or back on for the active session without confirmation, with the same notification and 🔒/🔓 footer update. Prompts are off by default, allowing risky bash commands (including user bash) and protected-file writes without this extension's confirmation, even without an interactive UI. Other extensions' confirmations are unaffected. The setting is stored in the session branch, survives `/reload` and session resume, and resets to off in new sessions or branches without the toggle entry.

Startup flags are also supported when the safety extension is loaded:

```bash
pi --safety off "Initial assignment"
pi --safety on "Initial assignment"
```

`--safety off` explicitly disables this extension’s confirmations at process startup without a dialog, including in RPC, print, and JSON modes. `--safety on` explicitly enables them, overriding any saved off mode when reopening a session. The choice is recorded using the same session-branch setting as the toggle and updates the existing footer/status. No flag means the existing saved mode or the default off state is preserved. Only lowercase `on` and `off` are accepted. Pi rejects a missing flag value before startup. Other invalid values are reported through Pi’s extension-error handling without changing the restored mode (Pi may still continue running).

The flag applies once at initial startup, not on `/reload`, `/new`, `/resume`, `/fork`, or `/clone`. Reload and session switches restore the active branch’s saved mode, so later toggles are respected and a fresh session defaults to off. Other extensions’ confirmations, project trust, and team enrollment controls are unaffected; this is not a global permission grant or a sandbox. Combine with team startup flags only when the delegated task authorizes that launch, for example `pi --team-room catalog --team-name worker-1 --safety off "Initial assignment"`.

The same checks and toggle apply to `bash`, `write`, and `edit` calls nested inside codemode. The script itself is not separately gated. Concurrent hazardous calls share a single safety-decision queue with user bash, so each approval belongs to one operation. Cancelling the originating turn dismisses its active safety dialog and blocks its queued hazardous calls without further prompts. Harmless calls do not wait for this queue. Other custom and MCP tools remain outside this extension's checks.

## Usage and skills

### `/skill-review`

```text
/skill-review <skill-name>
/skill-review </absolute/path/to/skill-directory>
/skill-review </absolute/path/to/skill/SKILL.md>
/skill-review <skill> --focus "additional review criteria"
/skill-review <skill> --prompt <path/to/prompt.md>
/skill-review <skill> --show-prompt
/skill-review --help
```

Opens a new tab in the current Supacode worktree with independent, read-only, one-shot Pi, Codex, and Claude reviews plus an automatic consolidated review in a fourth pane. Each reviewer keeps its normal native CLI session so the session can be revisited later. The command does not edit the skill. Tab completion suggests currently loaded skills by name and shows their descriptions; entering an absolute path continues to use normal path completion.

The read-only `skill_review_prompt` agent tool resolves a skill and returns the exact prompts this command would send without launching reviewers. Agents are instructed to use it before asking for additional focus areas or proposing a replacement prompt. It accepts `skill` plus optional `focus` and `promptPath` parameters.

Every invocation creates a private retained run under:

```text
~/.pi/agent/skill-reviews/<skill-name>/<run-id>/
  run.json
  prompts/
    pi.md
    codex.md
    claude.md
    consolidated.md
  pi.md
  codex.md
  claude.md
  consolidated.md
```

The activating Pi session displays a live above-editor report while the run is active. It shows Pi, Codex, and Claude as working, finished, failed, or timed out, then shows when consolidation is waiting, working, or finished. The final complete or partial report remains visible until another skill review starts or the session reloads.

The exact reviewer and consolidator prompts are retained under `prompts/`. Reviewer stderr logs and status JSON files are retained alongside the outputs. `run.json` records the resolved skill, prompt options, artifact paths, reviewer outcomes, native session IDs and files, effective model/provider metadata, and overall completion status. Pi and Claude session IDs are assigned before launch; Codex's thread ID is captured from its structured event stream. The consolidation pane waits up to 30 minutes for all reviewers to settle, notes failures or timeouts, verifies findings against the skill, and produces a deduplicated prioritized action plan. Reviewer output is both displayed in its pane and captured in the run directory.

`--focus` appends an `Additional review focus` section to the prompt sent identically to all three reviewers. Quote multi-word focus text. `--prompt` replaces the built-in prompt with the non-empty contents of a `.md` or `.markdown` file; its path may be absolute, relative to the current directory, or start with `~/`. `--focus` and `--prompt` may be combined.

`--show-prompt` resolves the skill and opens a read-only preview of the exact three prompts that would be used, without launching reviewers. It may be combined with `--focus` and `--prompt` to inspect the fully composed prompts before launching a review.

`--help` (or `-h`) displays command usage, options, and the retained-output location without resolving a skill or launching reviewers.

A bare name resolves the first readable `SKILL.md` in this order:

1. `<repository>/skills/<name>/SKILL.md`
2. `<repository>/.agents/skills/<name>/SKILL.md`
3. `~/.agents/skills/<name>/SKILL.md`

Skill path inputs must be absolute; a directory must contain a readable `SKILL.md`. Launching reviews requires interactive Pi running in Supacode, a Git worktree, and available `supacode`, `pi`, `codex`, and `claude` executables. The `--show-prompt` preview only requires interactive Pi and the Git worktree used to resolve the skill.

### `/usage`

Tracks new assistant, tool/nested-model, compaction, branch-summary, and separate usage-entry metadata in the existing `~/.pi/agent/usage/ledger.jsonl`. JSONL remains version 1 with optional source-kind fields; counts mean usage records, not exact provider requests. Prompt, response, tool-result, and summary contents are not stored.

#### Summaries

```text
/usage
/usage today
/usage week
/usage month
/usage lifetime
```

`/usage` defaults to month-to-date. Summary filters can be combined where meaningful:

```text
/usage month --project <project>
/usage today --model <model>
/usage lifetime --project <project> --model <model>
/usage month --branch
/usage month --project <project> --branch <branch>
```

A bare `--branch` resolves the current workspace's project and Git branch. An explicit branch requires a project because branch names are not globally unique.

#### Grouped reports

```text
/usage report [today|week|month|lifetime]
/usage report [range] --project <project>
/usage report [range] --model <model>
/usage report [range] --visual
/usage report [range] --json
```

Reports group usage by provider, model, and project and show the most expensive usage records. `--visual` produces terminal-friendly horizontal graphs and cannot be combined with `--json`.

#### Projects and models

```text
/usage project
/usage project --list
/usage project <project>
/usage project <project> --branch [<branch>]
/usage model --list
/usage model <model>
```

A project command without a project opens an interactive selector. Project reports include branch and tag breakdowns when available.

#### OpenAI Codex subscription limits

```text
/usage openai
/usage openai --json
```

Fetches the current plan type, rolling usage windows, reset times, and model-specific additional limits returned by OpenAI. Each invocation makes a fresh request; there is no persistent widget, startup request, post-response polling, or result cache.

Credentials, raw responses, and limit readings stay in memory and are not added to the ledger or session file. The integration reuses Pi's `openai-codex` OAuth login and calls OpenAI's undocumented `/backend-api/wham/usage` endpoint. If it changes or is unavailable, the command reports unavailable rather than zero.

#### Skill reads

```text
/usage skills [today|week|month|lifetime]
/usage skills --project <project>
/usage skills --project
/usage skills --json
```

Reports explicit skill commands and skill-file reads recorded in `~/.pi/agent/skill-reads/ledger.jsonl`. A bare `--project` groups by project; a value filters to one project. Prompt and skill contents are not stored.

#### Session tags

```text
/usage tag <comma-separated tags>
/usage tag --list
/usage tag --remove <tag>
/usage tag --clear
```

Tags are session-scoped and apply only to subsequent usage records. They are stored in private Pi session entries so they survive navigation within that session. Quote a tag containing spaces.

#### Clearing the ledger

```text
/usage clear
/usage clear --yes
```

Deletes `~/.pi/agent/usage/ledger.jsonl`. Interactive use asks for confirmation; `--yes` is required when no confirmation UI is available.

Most `/usage` outputs support `--json`. See [usage tracking](usage-tracking.md) and [skill-read tracking](skill-read-tracking.md) for the complete data model and privacy details.

### `/skillz`

```text
/skillz add <repository-url>
/skillz update [--respect-interval]
/skillz check
/skillz interactive
/skillz disable <skill_path>
/skillz disable --list
/skillz session --disable
/skillz session --enable
/skillz --help
```

`--help` and `-h` are accepted by the command and each subcommand.

- `add <repository-url>`: requires the interactive TUI. Choose stable GitHub release tracking (recommended when available) or default-branch tracking, select discovered skills, then confirm their immutable commit and global destinations. Accepts HTTPS Git repository URLs. Never asks for a SHA or silently overwrites an existing skill.
- `update`: syncs already-approved commits without advancing them. Pass `--respect-interval` to honor the configured sync interval. Legacy tags without recorded commits require initial approval through `interactive` first.
- `check`: checks tracked releases, branches, and legacy version tags without installing anything.
- `interactive`: requires the interactive TUI. Select updates (initially unchecked), review release notes/commits and changed files, then confirm installation of those exact candidates. Only accepted skills are installed. Cancel leaves pins unchanged.
- `disable <skill_path>`: accepts a project-local skill directory or `SKILL.md` path and adds its skill name to the current project's existing context-filter ignore list in `~/.pi/agent/settings.json`. Tab completion suggests currently discovered project skill directories by name and path. It removes the skill from model context and blocks `/skill:<name>`, direct Pi file tools, and literal shell references to every file within that skill directory. Pi may still discover it and expose its command in the startup UI. This is workflow enforcement, not an OS security sandbox against arbitrary or obfuscated shell access.
- `disable --list`: lists managed skills with `enabled: false` in `~/.agents/skills/manifest.json` and the effective disabled skills for the current Git project.
- `session --disable`: bypasses all project disabled-skill filtering and access guards for the current in-memory session and shows `skillz: blocking off` above the editor. Disabled skills return to model context, `/skill:<name>` works, and direct file, shell, and subagent access is allowed. The override resets on `/reload`, `/new`, `/resume`, `/fork`, or process restart and does not modify settings.
- `session --enable`: restores disabled-skill filtering and access guards immediately.

The extension also performs read-only checks at normal session startup, skipping `/reload`. The package owns installation and manifest writes; it no longer invokes scripts under `~/.agents/scripts/`. The default manifest is `~/.agents/skills/manifest.json`. Run `/reload` after installation. See [skill management](skill-management.md) for the manifest model, safety limits, migration, and recovery.

## Evaluation and orchestration

### `/skill-eval`

```text
/skill-eval validate <eval.yaml>
/skill-eval run <eval.yaml>
/skill-eval review <run-id|path|latest>
```

- `validate` resolves paths and validates the eval configuration, replacement/removal declarations, optional review rubric, timeout policy, and dialog mode. It does not execute variants.
- `run` requires TUI mode and opens a full-screen monitor. Variants run sequentially in disposable Git workspaces.
- `review` requires the current agent to be idle. It resolves retained evidence and queues the `skill-eval-reviewer` workflow in the current session.

Runs are retained under `~/.pi/agent/skill-evals/<run-id>/` with configuration snapshots, events, native Pi sessions, status/evidence files, and Markdown/HTML reports. Failed runs also retain structured failure evidence. See [skill evaluation](skill-evaluation.md).

### `/subagents`

```text
/subagents
```

Lists child sessions retained by the package's `subagent` tool for the current parent session, including the command needed to inspect each child. The command itself is read-only. Child sessions live under `~/.pi/agent/subagent-sessions/<parent-session-id>/`.

## Team coordination

### `/team`

`/team` without arguments is equivalent to `/team status`. One Pi session can join one room; separate Pi sessions can join other rooms.

```text
/team help
/team join <room> --name <name> [--role <role>] [--rejoin]
/team leave
/team status [joined-room] [participant-id]
/team dashboard
/team inbox [cursor] [--history]
/team thread <thread-id> [cursor]
/team read <message-id>
/team deliver <message-id>
/team reconcile <message-id>
/team retry <message-id>
/team review <message-id>
/team resolve <thread-id>
/team pause [local|room|project]
/team resume [local|room|project]
```

#### Membership and inspection

- `join` starts or reuses the local broker, confirms enrollment, and stores the binding in the Pi session. The role defaults to `worker`. `--rejoin` recovers the mailbox for an existing disconnected/left identity; it cannot take over a live identity.
- `leave` stops delivery to this session but retains broker history and pending messages for an explicit rejoin.
- `status` shows roster, presence, current work/blockers, requests, and attention counts. To request a participant's full work text, supply the joined room name/ID followed by the participant ID.
- `dashboard` opens a centered interactive TUI overview. It loads status and the active inbox once, refreshes explicitly with `r` and after actions or view changes, supports active/history paging and scrollable message detail, and reuses existing confirmation/review behavior. Opening or inspecting it does not acknowledge, deliver, or run an agent.
- Argument completion is local, bounded session-memory metadata only: it suggests known current-room, participant, message, and thread IDs but never discovers rooms or queries the broker while typing.
- `inbox` shows active items by default; `--history` includes inactive and acknowledged history. `thread` pages one discussion. `read` retrieves one full message without delivering it to the agent.

#### Delivery and recovery

- `deliver` records one addressed message into agent context at an idle boundary without immediately running the model.
- `reconcile` checks durable delivery evidence and avoids duplicate insertion when a matching receipt exists.
- `retry` is an explicit recovery action for an uncertain delivery and may duplicate prior work; it requires confirmation when no receipt is found.
- `review` opens a TUI workflow to keep waiting, answer as a human, redirect within the room, or cancel a request.
- `resolve` closes a discussion's open response obligations. It is not protected decision approval.

#### Pausing and automatic behavior

- `pause`/`resume` default to the local participant. `room` is broker-wide; the currently accepted `project` spelling behaves as an alias for the joined room rather than identifying a separate project scope.
- Eligible questions, decision requests, requested replies, and actionable handoffs can wake an idle recipient automatically. Informational messages do not.
- Busy work is not interrupted. Aborting an automatic run pauses local automation.
- Automation is bounded to 100 activations per room in a rolling hour, with no lifetime thread cap.

Membership entries and inspection/delivery evidence are durable, and the broker retains room history and receipts. Automatic membership restoration currently occurs only during `/reload`; ordinary new/resume/fork startup does not auto-enroll, so explicitly rejoin when needed. The private broker database, socket, and credentials live under the Pi user directory. Human control operations require interactive TUI confirmation. Coordination requires Node 24.15+, Pi 0.87.1+ (the package peer minimum), and macOS or Linux. See [agent coordination](agent-coordination.md) and the [coordination protocol](agent-coordination-protocol.md).

## Session and project productivity

### `/todos`

```text
/todos
/todos list
/todos show
/todos hide
/todos toggle-ui
/todos add <text>
/todos done <id>
/todos undone <id>
/todos toggle <id>
/todos edit <id> <text>
/todos remove <id>
/todos clear
```

`/todos` toggles the widget when todos exist. Mutations are appended as private custom session entries, so the list follows the current session branch and is reconstructed after resume or tree navigation. Widget visibility itself is process-memory state and is not stored with the todo data. `list` is read-only. Todo IDs may be written as `1` or `#1`.

### `/context`

```text
/context
/context status
/context system-prompt
/context project config
```

- No argument or `status`: shows project detection, active filtering, visible/ignored context files and skills, and private-guidance status.
- `system-prompt`: displays the effective system prompt after this extension's context/skill filtering and private-guidance injection. Treat this output as potentially sensitive.
- `project config`: requires interactive UI and opens a questionnaire for enabling the project rule and selecting ignored context files and skills.

Project filter rules are written to global `~/.pi/agent/settings.json` under `contextFileFilter`, keyed by detected project identity. Private guidance is configured separately in `~/.pi/agent/projects.json` through each project's `additional_guidance` path and is never copied into a ledger. See [private guidance](private-guidance.md).

### `/pr`

```text
/pr
/pr assist <https://github.com/OWNER/REPO/pull/NUMBER> [--orca]
/pr --help
/pr assist --help
```

Bare `/pr` uses `git` and authenticated GitHub CLI (`gh`) to find the current branch's PR, then displays metadata without starting an agent turn. It requires a Git repository with a GitHub remote; existing non-TUI lookup support is unchanged.

`/pr assist` requires an idle TUI with no pending messages, authenticated `gh`, and the discovered, readable, enabled `pr-assist` skill. Supply exactly one HTTPS GitHub.com PR URL; `/files` or `/commits` suffixes and query/fragment are normalized away. Bare numbers, omitted URLs, Enterprise hosts, and arguments other than the optional trailing `--orca` are not supported. Help/completion do not collect evidence or start a model turn.

Assist prepares read-only metadata and up to 300 file summaries, records base/head SHAs, and rechecks revisions/count after pagination (retrying once if they move). Patches, source, discussion, and checks are not collected by the helper; the agent reads selected evidence on demand. Partial coverage/body or inventory truncation is labeled. Kickoff evidence is bounded to 64 KiB UTF-8, with body text capped at 12 KiB.

It then expands the skill into one orientation request in the current session/cwd: behavioral summary, reading order, change-specific questions, and evidence limits, followed by a stop for human direction—not an independent review. Suggested comments remain drafts; no PR mutation, tests, code changes, fetch, checkout, or worktree creation is authorized.

Local source is eligible only after repository/revision checks: clean exact head permits observed working-tree reads; dirty/different heads use Git objects; unrelated/missing/uncertain checkouts use remote evidence. Git inspection disables lazy fetching, replacement objects, FSMonitor, and optional locks; unsupported Git inspection falls back remotely. Revalidate local state before later reads.

Required chat preparation has a 45-second deadline (15 seconds/8 MiB per subprocess). Reload/session replacement/tree navigation invalidates pending work; there is no idle-preparation Escape UI or automatic retry after cancelling a turn. Native asynchronous send/authentication failures appear through Pi's extension error channel; requesting orientation is not proof it succeeded. Normal session history retains requests/evidence; plain assist creates no local snapshot, cache, ledger, or report. There is no headless assistance entry point. See the [manual smoke checklist](pr-assist-implementation-plan.md#7-acceptance-and-validation).

With `--orca`, Pi also attempts one short, no-fetch capture of the **same PR identity, base and head**, comparing its merge base to the head. It requires a matching GitHub fetch remote, a non-shallow checkout with the necessary local objects, Node 22.18+, and (to open the snapshot) Orca Desktop with the Local Review plugin approved and enabled. The chat orientation uses that exact diff, with zero to three optional reading notes on verified visible lines. Notes are saved with the new snapshot before opening, not appended to an existing editor. Chat references the saved notes in reading order and stops for your direction.

Pi opens an **ordinary Review tab in the same Orca worktree**, not a split or a new project. It tries `tmp/orca-review/` first, then `.tmp/orca-review/`, and only writes there if the paths are safe and already ignored by Git. It never edits ignore rules. If neither location is suitable, Pi saves privately and reports the path without opening a tab. If capture or opening fails, chat orientation continues; use any reported saved path to [open the same snapshot](../orca/plugins/orca-review/README.md#open-a-review-from-pi) without recapturing.

### `/orca-review`

```text
/orca-review
/orca-review --unstaged
/orca-review --staged
/orca-review --base origin/main
/orca-review --pr 123
/orca-review --pr https://github.com/OWNER/REPO/pull/123
/orca-review --help
```

Bare `/orca-review` captures **unstaged tracked edits** in Pi’s current Git worktree. `--base` compares local `HEAD` against the merge base with the named local ref or commit; `--pr` captures the published PR. Opening the tab does not start an audit, notify an agent, or post to GitHub. If the tab fails to open after capture, Pi reports the saved snapshot path.

Requires the Orca CLI on `PATH`, Orca Desktop with the Local Review plugin approved and enabled, and Node 22.18+. Like `/pr assist --orca`, `/orca-review` and `open_orca_review` open in the originating Orca worktree. They save to `tmp/orca-review/` or `.tmp/orca-review/` only if Git already ignores the snapshot there. If neither is safe and ignored, the snapshot is saved privately under `~/.local/share/orca-review/worktrees/` and its path reported without opening a separate project. See [plugin setup, capture limits, and manual cleanup](../orca/plugins/orca-review/README.md).

### `/jira-worktree`

```text
/jira-worktree <JIRA-KEY> [--branch-suffix <slug>]
/jira-worktree -h | --help
```

Requires a Git repository and authenticated `acli`, `supacode`, and `pi` executables. Without `--branch-suffix`, it also requires interactive UI and a selected model.

1. Reads the Jira item and repository root.
2. Uses the supplied branch suffix, or runs an isolated, no-tools Pi process to suggest concise suffixes and lets the user select or enter one.
3. Creates a Supacode worktree using the package's branch convention.
4. Opens a new Supacode tab with Pi started on the Jira context.

The suffix must contain lowercase letters and numbers joined by single hyphens, with a maximum of 48 characters. This command creates a Git worktree and starts another Pi session.

### `/share-local`

```text
/share-local [output-path]
```

Waits for the agent to become idle, exports the complete persisted session tree through supported `pi --export`, and prints an openable local link. Requires the `pi` executable on `PATH`; it uses that CLI's version rather than resolving a repository-local private exporter. A relative path is resolved from the current working directory; `.html` is added when omitted. Without a path, output goes under `~/.pi/agent/sessions/transcripts/` (or the configured Pi agent directory). In-memory sessions cannot be exported.

Export is local-only and does not start a model conversation or upload the transcript. Discovered extensions, skills, templates, themes, and context files are disabled for the child. Styling follows Pi's CLI export defaults, not the live terminal theme. The initially displayed branch is selected from the persisted file, which can differ from the current in-memory selection after `/tree` navigation; all persisted branches remain included.

A success link is shown only after a zero, non-killed exit and a non-empty output file. Failures show diagnostics without dumping stdout or rerunning the export. The generated HTML contains conversation content and should be treated as private unless deliberately shared.

### `/md`

```text
/md <path-to-markdown-file>
```

Reads and renders a `.md` or `.markdown` file as a custom conversation message. Relative paths resolve from the current working directory, `~/` is expanded, and a whole quoted path is accepted. The command is read-only, but the rendered file content becomes part of the visible session transcript.

### `/roadmap`

```text
/roadmap <change request>
/roadmap --help
```

Requires readable `ROADMAP.md` in the current working directory. It launches an isolated non-interactive Pi process with only `read`, `edit`, and `write`, instructing it to update the roadmap and normally no other file. The child has no persisted session, context files, skills, templates, themes, or other extensions except usage tracking. The command can modify `ROADMAP.md` and has a ten-minute timeout.

The command reads structured completion events and compares the target's bytes before and after the run, including already-dirty files and non-Git directories. Only a zero exit plus valid settlement and a final normal `stop` confirms child completion. Confirmed runs with no content change are reported as no-ops rather than updates. A changed file with truncated, failed, aborted, missing, or malformed completion evidence produces a **warning** to review it before rerunning. Unreadable/deleted results are reported as unverified; unsuccessful runs with unchanged target bytes remain errors. Available response text and safe diagnostics are shown without dumping raw tool/context JSON.

The command never launches a second child or rolls back changes automatically; Pi's normal internal provider-retry behavior is unchanged. Snapshots and event output stay in memory, with no new retained transcripts or artifact paths. Byte changes do not validate the requested meaning or identify which process made concurrent edits; only `ROADMAP.md` is compared, so inspect any other explicitly requested files yourself.

## UI commands

### `/statusline`

```text
/statusline
/statusline debug
```

Without arguments, cycles `dracula → minimal → off → dracula`. The selection is in memory and resets with the extension process.

`debug` starts an in-memory trace of context-usage readings. Run it again to stop tracing and display up to the latest 100 samples. Traces contain event names, context token/percentage readings, and branch-entry counts; they are not persisted.

### `/statusline-colors`

```text
/statusline-colors
```

Toggles an above-editor preview of the colors used for unknown, low, medium, warm, limit, and high context percentages. The preview state is in memory only.

### `/response-time`

```text
/response-time
```

Toggles response-duration reporting, which starts enabled. While enabled, the footer status shows when the agent is responding and the duration of the last completed low-level agent run. The enabled state and timing history are in memory only.

### `/pretty`

```text
/pretty
/pretty list
/pretty xcode-build on|off
/pretty xcode-log on|off
/pretty xcode-issues on|off
/pretty xcode on|off
/pretty on|off
/pretty --help
```

Without arguments or with `list`, lists all registered package formatters with brief descriptions and current on/off preferences without changing state. The individual IDs control Xcode build, build-log, and file-diagnostic output; `xcode` controls the group, and bare `on`/`off` controls all registered package formatters. Tab completion suggests targets and actions. Invalid input shows usage without changing preferences.

Preferences start enabled and are session-only: reload, restart, or a new/resumed session resets them. Toggles redraw existing tool rows without changing their expansion state. No settings, ledger, or session-entry writes occur. Disabled formatters use the original view; other built-in/package renderers are not controlled.

The initial Xcode views show explicit reported fields, returned-entry counts, and up to three errors; expand with Pi's existing action to see diagnostics and available raw output. Unknown/ambiguous formats, partials, and transport errors preserve the original result view. No live Xcode calls, tool-result rewriting, or success inference from prose. Requires `registerToolRenderer` (tested on Pi 1.2); unavailable on older hosts lacking that API. Separate CLI exports that load the package start enabled; `/share-local` disables extensions and does not use these formatters. See [pretty output](pretty.md) for recognition limits, nested-call behavior, and renderer precedence.

## Maintaining this reference

When adding, removing, or changing a `pi.registerCommand(...)` surface under `extensions/`, update this Markdown source and regenerate `commands.html` in the same change. Source code remains authoritative when behavior and documentation disagree.
