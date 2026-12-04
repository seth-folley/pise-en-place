# pise-en-place

Pi extension package for agent workflow customizations. This repo is the source of truth for Pi safety checks, usage tracking, status UI, skill upkeep, context filtering, PR helpers, markdown output, local sharing, session todos, and roadmap maintenance.

## Install as a local Pi package

From the repository root, install this repo instead of symlinking files into `~/.pi/agent/extensions`:

```bash
pi install .
```

Pi adds the local package path to `~/.pi/agent/settings.json` and loads the resources declared in `package.json` under the `pi` key.

For project-only use, run this from the target project's root, replacing `/absolute/path/to/pise-en-place` with the path to your checkout:

```bash
pi install -l /absolute/path/to/pise-en-place
```

After changing extension code in an active Pi session, run Pi's `/reload` command.

For editor validation/completion, see [configuration schemas](docs/configuration-validation.md): published Pi settings/models/keybindings references plus shipped schemas for Pise configuration and eval inputs. These are editor/CI aids; runtime defaults, error policies, permissions, and user files are unchanged.

## Standalone Supacode installer

[`supacode-install`](docs/supacode-install.md) builds the latest stable Supacode release in Debug and installs it on macOS. It works independently of Pi.

## What's included

See the complete command reference in [HTML](docs/commands.html) or its agent-friendly [Markdown source](docs/commands.md) for syntax, behavior, persistence, prerequisites, and side effects of every slash command provided by this package.

### Safety

- `extensions/safety/index.ts` detects risky bash, edit, and write operations.
- Safety prompts are off by default. When enabled, dangerous operations require confirmation before running. `/safety toggle` or **Alt+Shift+S** disables or re-enables these prompts for the current session without confirmation; `/safety` shows the current state. Dracula and minimal footers show 🔒 before the model when safety prompts are on, or 🔓 when off.
- Start with `pi --safety off "Initial assignment"` to disable this extension’s confirmations without a dialog, or `--safety on` to explicitly enable them (including when reopening a session saved with safety off). Both work headlessly. The startup choice is saved in the session branch; reload respects later toggles, new sessions default to off, and forks/resumes restore their own branch mode without reapplying retained CLI flags. Other extensions’ confirmations are unaffected. See [safety startup details](docs/commands.md#safety).
- When safety prompts are enabled, the same checks apply to `bash`, `write`, and `edit` calls nested inside codemode; the outer JavaScript script does not require a separate approval. Concurrent safety decisions are queued one at a time across tool calls and user bash. Cancelling the originating turn dismisses its active dialog and blocks its queued hazardous calls without showing more prompts; harmless calls are not held up by the queue.
- Safety does not gate other custom or MCP tools, whether called directly or through codemode.
- A deliberately small, workspace-scoped read-only shell grammar (`find`, `rg`, read-only Git/GitHub queries, shell tests, and safe output piping) runs without confirmation; ambiguous syntax, external paths, and effectful commands remain gated.
- Optional portable home-directory roots can be added in `~/.pi/safety.json`; safety reads it for each permission check, it is never created automatically, and mutations remain gated:

  ```json
  { "version": 1, "readOnlyPaths": ["$HOME/.pi", "$HOME/Development"] }
  ```
- Risky bash commands can be blocked pending an agent-written explanation before the user retries.
- Each displayed safety dialog and its allow/block/explain decision is recorded as a private `pise-en-place:safety-dialog` entry in the Pi session JSONL for later inspection.

### Usage and skill tracking

- `extensions/usage/index.ts` records new assistant, tool/nested-model, compaction, branch-summary, and separate usage-entry costs in the existing private JSONL v1 ledger. Optional source-kind metadata is backward-compatible with the macOS reader; resumed/forked history is not backfilled.
- `/usage` reports by range, project, branch, model, provider, and skill usage, with JSON and visual report options.
- `/usage openai` fetches the current OpenAI Codex subscription windows on demand without a persistent widget or background polling.
- `extensions/skills/read-ledger.ts` tracks explicit skill command usage and skill-file reads without storing prompts or skill contents.
- See `docs/usage-tracking.md` and `docs/skill-read-tracking.md`.

### Pise macOS companion

- Open [`mac/Pise.xcworkspace`](mac/Pise.xcworkspace) to edit the macOS 26+ app project and local package together.
- [`mac/Pise/Pise.xcodeproj`](mac/Pise/Pise.xcodeproj) is the thin SwiftUI menu bar app shell.
- [`mac/PiseKit/Package.swift`](mac/PiseKit/Package.swift) owns the dashboard, TCA reducers/dependencies, ledger reporting, and tests. Link its **PiseKit** product to the app target once in Xcode as described in the companion documentation.
- Shows usage totals/charts, project/model/branch/tag breakdowns, and skill load events from the existing local ledgers.
- Local-only, read-only, non-sandboxed; no account, network requests, or ledger changes. Built separately from the Pi package.
- See [`mac/README.md`](mac/README.md) for building, testing, reporting semantics, and limitations.

### Skill upkeep

- `/skillz add <repository-url>` discovers skills in an HTTPS Git repository, lets you choose release or default-branch tracking, and installs selected skills globally at an approved immutable commit. Stable GitHub releases are recommended when available; otherwise the default branch is recommended. No SHA setup question, plugin installation, or setup-script execution.
- `extensions/skills/update-agent-skills.ts` and `extensions/skills/manager/` own discovery, checks, installation, and rollback; they no longer invoke external global scripts.
- Startup and `/skillz check` report newer releases/commits without changing installed pins.
- `/skillz interactive` lets you select updates, review release notes/commits and changed files, then approve exact revisions. It also explicitly approves initial commit pins for legacy tag entries.
- `/skillz update` syncs already-approved pins without advancing them. Run `/reload` after installing or updating skills. See [skill management](docs/skill-management.md) for manifest compatibility, limits, and interrupted-install recovery.
- `/skillz disable <skill_path>` blocks a project-local skill and its supporting files from normal Pi skill-loading workflows for the current project; Tab completion suggests discovered project skill paths. This is workflow enforcement, not an OS security sandbox against arbitrary or obfuscated shell access.
- `/skillz disable --list` shows globally disabled managed skills and effective disabled skills for the current project.
- `/skillz session --disable` bypasses all disabled-skill context, command, file, shell, and subagent guards in memory until reload or session replacement and shows `skillz: blocking off` above the editor; `/skillz session --enable` restores them without changing settings.
- `/skillz --help` and each subcommand's `--help`/`-h` option show usage details.
- `/skill-review <name-or-absolute-path>` opens a current-worktree Supacode tab with independent read-only Pi, Codex, and Claude reviews plus automatic consolidation. Tab completion suggests currently loaded skills by name while preserving normal absolute-path completion. The activating Pi session keeps an above-editor status report showing each reviewer’s progress and the consolidation phase through completion. Reviewer sessions remain available in their native CLIs, and outputs are retained under `~/.pi/agent/skill-reviews/<skill-name>/<run-id>/`. Use `--focus` to append review criteria, `--prompt <file.md>` to replace the built-in prompt, `--show-prompt` to preview the exact composed prompts, or `--help` for command usage. The read-only `skill_review_prompt` tool gives agents the exact composed prompts before launch.

### HTML documents

- `skills/html-docs/SKILL.md` guides agents through creating self-contained HTML explainers, comparisons, and diagram-rich system walkthroughs, with offline-friendly defaults and explicit validation limits.
- Invoke it with `/skill:html-docs <request>`, or ask for an HTML document naturally. Reload Pi after adding or changing the skill.
- Three self-contained starters share the approved dark style and light print output: [Explainer](skills/html-docs/assets/explainer.html), [Decision brief](skills/html-docs/assets/decision-brief.html), and [System walkthrough](skills/html-docs/assets/system-walkthrough.html). Agents adapt their illustrative content and structure rather than inheriting sample conclusions. Each embeds its CSS; no generator, browser dependency, or publishing command is added.
- The original [style preview](skills/html-docs/assets/style-preview.html) is retained as a historical visual reference, not a starter. Static tests check starter structure, references, shared CSS consistency, and palette contrast; rendered output still needs browser review.

### Skill evaluation

- `/skill:skill-eval-creator` guides agents through inspecting, proposing, confirming, and writing simplified eval YAML files without running them.
- `/skill-eval validate <eval.yaml>` strictly parses the skill-evaluation schema and checks the workspace and replacement source files.
- `/skill-eval run <eval.yaml>` executes variants sequentially in disposable Git workspaces with a full-screen monitor, retained Pi sessions/evidence, and Markdown/HTML reports.
- Stopped runs retain their exact failure phase, structured error chains/subprocess output, final lifecycle event, artifact completeness, and diagnostic hints in `failure.json`.
- An optional same-basename `<eval>.review.yaml` sidecar records reviewer-only objectives and expectations; it is validated and retained but never submitted to the evaluated agent.
- `/skill-eval review <run-id|path|latest>` resolves settled retained evidence and dispatches `/skill:skill-eval-reviewer` in the current session.
- The reviewer applies a common ordinal rubric and writes validated `review.json` plus deterministic `review.html` under the run's versioned `reviews/` directory.
- Validation does not inspect replacement targets, Git state, models, tools, symlinks, or project contents.
- See `docs/skill-evaluation.md` for usage and `docs/skill-evaluation-implementation-plan.md` for the detailed evidence and monitor contract.

### UI helpers

- `extensions/ui/dracula-status-line.ts` adds the Dracula/minimal status line with branch, model, token, cost, context, and extension status details. Token/spend totals cover the full session across branches and usage sources; `Σ` includes cache tokens, while the context bar still reflects active context. A `~` context percentage is a retained estimate used while Codex tool-use usage metadata is incomplete; after compaction it shows `--%` until Pi reports reliable post-compaction usage.
- `/statusline` cycles status line modes; `/statusline-colors` toggles context color examples. `/statusline debug` toggles an in-memory trace of Pi context-usage readings and shows the samples when disabled.
- `extensions/ui/response-time.ts` tracks response timing; `/response-time` toggles reporting.
- `extensions/ui/interactive-agent-questions.ts` exposes the `ask_user` tool for guided TUI questions. Question titles and prompts wrap to the available terminal width in both single-question and tabbed dialogs.
- `extensions/ui/pretty/index.ts` adds `/pretty` / `/pretty list` to show formatter names, descriptions, and on/off states, plus session-only individual/group/all formatter toggles. Initial Xcode build/log/file-diagnostic views show conservative summaries with up to three errors and expandable raw details; unknown formats retain their original result view. Toggles redraw existing/resumed tool rows without changing execution or stored results. Requires Pi's tool-renderer API (tested on 1.2). See [pretty output](docs/pretty.md).
- Safety permission prompts and `ask_user` questions send a rich attention notification to their originating Supacode surface; the notifier respects Supacode's notification settings and is inert in other terminals.

### Subagent orchestration

- `extensions/orchestration/subagent/` gives the main agent a `subagent` tool for isolated **scout**, **researcher**, and **reviewer** work. It supports one task or independent parallel tasks (up to 8 tasks, 4 at once); package-owned definitions keep role behavior consistent.
- Caller guidance routes **scout** to code mapping, **researcher** to behavioral investigation and alternatives, and **reviewer** to challenging defined changes or claims. Assignments should be self-contained (question, scope/diff base, known evidence, approved constraints, relevant guidance paths, and deliverable); children do not inherit the parent's conversation, automatically loaded context files, skill catalog, or toolset. Parallel scopes should be independent unless overlapping review is intentional.
- Each child prompt combines package-owned `extensions/orchestration/subagent/guidance.md` with its role instructions. Shared rules require precise evidence, explicit uncertainty and blockers, truthful verification claims, and concise handoffs. Scouts return compact maps; researchers lead with answers; reviewers distinguish substantiated problems from optional improvements. Callers must check material findings and preserve coverage gaps rather than treating no findings as proof of correctness.
- Subagents are read-only by default. The reviewer can use Bash only for read-only Git inspection; this restriction is instruction-based, not an OS sandbox. Other roles have file-inspection tools only. Missing capabilities should be reported, not worked around. These guidance changes do not expand tool permissions or change model defaults. The tool row shows a compact parallel/completion summary and expands to each role's exact task and status. Completion requires a zero exit, settlement evidence, and a final normal `stop`; aborted, failed, truncated, and incomplete children are labeled separately and retained. Mixed parallel batches preserve successful results but mark the overall tool result unsuccessful. While active, an above-editor activity tray shows each role, live tool activity, and terminal outcome; it remains visible until the parent agent finishes its turn.
- Each subagent also saves an isolated native Pi session under `~/.pi/agent/subagent-sessions/<parent-session-id>/`. Run `/subagents` in the parent session to list retained children and copy the `pi --session-dir … --session …` command needed to inspect one. Child sessions are linked to the parent without adding their full transcripts to the parent context. Their usage session inherits the parent's active usage tags and adds `subagent` plus `subagent-<role>`.
- Package defaults use `gpt-6-luna` for scout (low thinking) and `gpt-6.2-sol` for researcher (medium) and reviewer (high). For each exact model ID, Pi uses whichever of `openai` or `openai-codex` lists it as available. If both do, the parent session's provider breaks the tie; if neither does, or the tie remains, the subagent reports an error before launching. It does not substitute a different model or retry via another provider.
- Configure defaults and per-role model/thinking overrides in global `~/.pi/agent/settings.json` and optional project `.pi/settings.json`; project values override global values. A model override is passed to Pi unchanged, so use `provider/model` to pin the connection. A thinking-only override still uses automatic provider selection:

  ```json
  {
    "subagents": {
      "defaults": { "model": "openai-codex/gpt-6.2-sol", "thinking": "medium" },
      "agents": {
        "scout": { "model": "openai-codex/gpt-6-luna", "thinking": "low" },
        "reviewer": { "thinking": "high" }
      }
    }
  }
  ```

### Agent-team workflow foundation

- [`skills/agent-team-workflow/SKILL.md`](skills/agent-team-workflow/SKILL.md) supplies shared principles for planning, onboarding, independent execution, recovery, ownership, and acceptance. It applies across projects and team structures; specialist skills still supply technical methods.
- Use `/skill:agent-team-workflow Help plan a team for …`, or ask for team-workflow help naturally. Each participant should explicitly read the skill and the relevant team brief; loading it in the planner's session does not load it in teammates' sessions.
- [Planning and handoff examples](skills/agent-team-workflow/references/planning-and-handoffs.md) help turn the principles into substantial assignments and clear results without mandatory forms, timers, or reporting loops.
- The existing `./skills` package registration includes it. Run `/reload` after adding or changing the skill. This is on-demand guidance, not automatic injection, agent creation, an authority grant, or a guarantee of unattended execution. No new runtime tool or configuration is added.

### Agent coordination (autonomous communication)

- `extensions/coordination/index.ts` adds `/team` (including local-ID completion and an explicit dashboard), `team_status`, `team_send`, `team_read`, and a persistent team widget.
- An automatically managed local Unix-socket broker owns SQLite-backed rooms, messages, inboxes, presence, and delivery recovery. Multiple isolated teams can run concurrently; the pilot joins one room per Pi session.
- Reload Pi, then `/team join <room> --name <name> --role worker`. Or launch a new member with `pi --team-room <room-name> --team-name <fresh-name> "Initial assignment"`: the flags authorize automatic enrollment without confirmation, including headless modes, as role `worker`. No implicit rejoin; flags are not reused on session switches. Joining starts/reuses the broker automatically; it shuts down after 60 seconds without connections. No normal setup/teardown commands.
- Eligible messages automatically wake idle recipients or wait for busy agents to settle. Questions, requested replies, decision requests, and actionable handoffs are eligible; informational traffic never wakes agents.
- Durable limits: 100 activations/room/rolling hour with no lifetime thread cap, with batching, pause-on-abort, and conservative uncertain-delivery recovery. No managed spawning or moderator/decision approval tools. Startup flags do not keep print/JSON processes alive; use a terminal or a supervised RPC host for persistent teammates. Requires Node 24.15+ and Pi 0.87.1+ on macOS/Linux; completion handling is tested against Pi 1.2.0.
- See [setup, commands, privacy, recovery, and live smoke test](docs/agent-coordination.md) and [protocol v1](docs/agent-coordination-protocol.md).

### PR assistance

- `skills/pr-assist/SKILL.md` helps you review a PR: it starts with a behavioral summary, suggested reading order, and change-specific questions—not an independent agent review.
- [`/orca-review`](docs/commands.md#orca-review) opens unstaged tracked edits in Orca Desktop. Use `--staged`, `--base <ref>`, or `--pr <number-or-URL>` to pick another diff. Pi agents can use `open_orca_review` with the [`orca-review` skill](skills/orca-review/SKILL.md) to open diffs and handle local inline discussions without posting to GitHub. New snapshots use the worktree’s Git-ignored `tmp/orca-review/` or `.tmp/orca-review/` so reviews open next to the branch. If neither location is suitable, the snapshot is saved privately and its path reported without opening a separate project. See [Orca setup and storage](orca/plugins/orca-review/README.md).
- Use `/pr assist <https://github.com/OWNER/REPO/pull/NUMBER>` in an idle TUI to prepare evidence and start orientation in the current session/cwd. Requires authenticated `gh` and the available/enabled skill. Add `--orca` to save a pinned snapshot with optional local reading notes and open an Orca Review tab in the current worktree. It uses the first safe location Git already ignores (`tmp/orca-review/`, then `.tmp/orca-review/`); otherwise it saves privately and reports the path without opening a separate project. It never fetches missing objects. `/pr --help` and `/pr assist --help` describe usage. Direct `/skill:pr-assist <PR URL>` and ordinary requests still work; follow up with a walkthrough, specific concern, or comment draft. An agent-led review requires an explicit request.
- Read-only by default: no checkout, fetch, code changes, or test execution without separate authorization. Comments remain drafts; the skill never posts or mutates a PR. It identifies inspected revisions and evidence limitations.
- Reload Pi with `/reload` after adding or changing the skill. The existing package skill-directory registration includes it automatically.
- Preparation captures exact base/head revisions and at most 300 file summaries, rechecks revision stability, and labels missing/truncated evidence. It uses remote evidence for unrelated/missing checkouts and Git objects for dirty/different local heads. No automatic fetch, checkout, or worktree creation.
- Preparation is bounded to 45 seconds and is invalidated by reload/session replacement/tree navigation. Evidence and requests remain in normal session history; no new cache/report is created. There is no launch flag or headless assist entry point. Bare `/pr` remains a display-only current-branch lookup. See [command details](docs/commands.md#pr).

### Productivity helpers

- `extensions/productivity/current-pr.ts` adds `/pr` and the `get_current_branch_pr` tool for read-only GitHub PR lookup via `gh`, with structured lookup data in codemode and opt-in PR bodies.
- `extensions/productivity/jira-worktree.ts` adds `/jira-worktree <JIRA-KEY> [--branch-suffix <slug>]`: it reads the story through authenticated `acli`, uses the supplied suffix or asks an isolated no-tools Pi agent for concise options, then creates a Supacode worktree and starts Pi there with a concise ticket brief. Use `-h` or `--help` for command help.
- `extensions/productivity/fast.ts` adds `/fast` / `Alt+Shift+F` (toggle), `/fast on|off`, and `/fast status` for native `openai`/`openai-codex` Responses connections. It always starts off, stays runtime-only, and resets on session/tree or provider/model changes; resume, fork, and `/reload` never restore activation. Enabled mode requests priority service without changing thinking and shows highlighted `⚡ fast` after model/thinking in Dracula and minimal footers. Other providers, proxies, virtual models, and non-Responses APIs cannot enable it. Requires Pi 1.2.0+; model/account eligibility is not preverified and additional cost/usage may apply. See [Fast mode](docs/fast.md).
- `extensions/productivity/autocompact/` adds opt-in `/autocompact` with a 250k-token ceiling, agent/user warnings at 80% and 90%, and the `compact_context` tool. A colored `≡` beside the footer context bar shows threshold status; `/autocompact status` shows current use and limits. Requires Pi 0.87.1+; run `/autocompact on` to enable. See [automatic compaction](docs/autocompact.md).
- `extensions/productivity/context.ts` adds `/context` status and `/context project config` for project-specific context-file and skill filtering, plus private project guidance injection.
- See `docs/private-guidance.md` for private per-project `additional_guidance` files and `additional_skills` paths to globally stored, project-assigned skills.
- `extensions/productivity/todos.ts` adds `/todos`, the `todo` tool, and a session-scoped todo widget. Todo, team, and PR lookup tools expose structured objects to codemode in the `pise` discovery namespace (alias `pise-en-place`) while preserving callable names, exposure, and readable output; todo IDs require positive safe integers, and nested todo mutations retain branch-aware state. See [structured tool results](docs/structured-tool-results.md) for discovery, return shapes, errors, and the string-to-object compatibility change.
- `extensions/productivity/local-share.ts` adds `/share-local` for local HTML transcript export through supported `pi --export` (requires `pi` on `PATH`). Existing destinations and clickable links are preserved; export styling and initial branch selection follow the CLI rather than live UI state.
- `extensions/productivity/markdown-output.ts` adds `/md <path>` for rendering markdown file contents.
- `extensions/productivity/copy-session-id.ts` adds `alt+s` to copy the current session ID.
- `extensions/productivity/cut-input.ts` adds `ctrl+shift+x` to cut the current input and `alt+/` to copy it (when present) and begin a slash command.
- `extensions/productivity/roadmap-writer.ts` adds `/roadmap <request>` to update `ROADMAP.md` through an isolated Pi process. It checks structured completion and before/after file bytes; changed-but-unconfirmed work gets a review warning, never an automatic task rerun or rollback.

### Model-selection skill

- [`skills/model-selection/SKILL.md`](skills/model-selection/SKILL.md) classifies agent assignments by **task family × complexity × responsibility**, then looks up the prescribed OpenAI model and reasoning effort. Closest-fit rules handle mixed or imperfectly matching assignments without inventing a separate selection strategy.
- **Implementation maps to GPT-6.2 Sol + medium for Bounded, high for Investigative, and max for Systemic**, for both Specialist and Outcome owner.
- **Codebase discovery maps to GPT-6.2 Sol + medium for Bounded and high for Investigative/Systemic**, for both Specialist and Outcome owner.
- **Research maps to GPT-6.2 Sol + medium for Bounded and high for Investigative/Systemic**, for both Specialist and Outcome owner.
- **QA assessment maps to GPT-6.2 Sol + medium for Bounded and high for Investigative/Systemic**, for both Specialist and Outcome owner. It covers behavioral verification and integrated QA outcomes; appearance-focused assessments use the separate **Visual verification** family.
- **Visual verification maps to GPT-6.1 Terra + medium for Bounded and GPT-6.2 Sol + high for Investigative/Systemic**, for both Specialist and Outcome owner.
- **Diagnosis, Design and planning, and Coordination and integration map to GPT-6.2 Sol + medium for Bounded and high for Investigative/Systemic**, for both Specialist and Outcome owner.
- **Review maps to GPT-6.2 Sol + medium for Bounded, high for Investigative, and xhigh for Systemic**, for both Specialist and Outcome owner.
- **Communication maps to GPT-6.1 Terra + medium for Bounded and GPT-6.2 Sol + high for Investigative/Systemic**, for both Specialist and Outcome owner.
- **All 60 cells are populated.** Use `/skill:model-selection Classify this assignment: …` or ask naturally. The skill returns the approved pair or identifies the mapping gap; it does not invent a model choice. It is self-contained: consumers do not research benchmarks or load maintenance material to select a model.
- The existing `./skills` package registration includes it; run `/reload` to discover it in an active session. No runtime tool, automatic routing, model switch, or configuration change is added.
- [Reusable classification evaluations](evals/model-selection/README.md) cover selected task boundaries, parent/delegate responsibility, and unavailable mappings. They keep expected pairs relative to the matrix retained in each run and copy only the decision skill, not the reviewer answer key. `npm run validate` checks the files and copy layout; model-backed execution remains manual and separately authorized. These evaluate policy use, not model suitability.

### Model-selection maintenance skill

- [`skills/model-selection-maintenance/SKILL.md`](skills/model-selection-maintenance/SKILL.md) is the separate, explicit-invocation authoring workflow. Run `/skill:model-selection-maintenance Review Implementation mappings` or `/skill:model-selection-maintenance Assess the new OpenAI release` for a proposal, not an automatic matrix update.
- It uses [BenchmarkList's read-only interfaces](skills/model-selection-maintenance/references/benchmarklist.md), official model documentation, and retained evidence to propose specific cell changes. The [OpenAI reference](skills/model-selection-maintenance/references/openai.md) is dated research background. Source scores, reasoning settings, harness differences, provenance, and uncertainty remain on the maintenance side. Proposals weigh task-specific quality against cost, latency, and correction effort: stronger choices need a meaningful marginal benefit, while cheaper choices need evidence of suitability. Neither cheapest-first nor strongest-first is the policy; consuming agents still only classify and look up approved mappings.
- Research starts with representative assignments and plausible candidate pairs, not leaderboard coverage. [LiveBench](https://livebench.ai/) and [OpenAI's interactive guide](https://learn.chatgpt.com/docs/model-selection) complement BenchmarkList: measured suites remain distinct from editorial recommendations and untested effort choices. Approved records retain decision-critical excerpts and prioritized follow-up with review triggers and an owner or explicit unassigned status. Suggested local comparisons use predeclared acceptance checks, representative controls, and disclosed adjudication/sampling limits; preparation and execution need separate authorization.
- After approval of specific changes, it updates only those mappings and necessary status/docs/tests, and saves a [dated review record](skills/model-selection-maintenance/references/review-record.md) under `skills/model-selection-maintenance/reviews/`. Saving a no-change or inconclusive record also requires approval. Research alone does not write artifacts; records are created when needed, not prepopulated.
- The existing package registration includes both skills. Maintenance uses `disable-model-invocation: true` to stay out of automatic skill selection; invoke it explicitly after `/reload`. Weekly/new-release reviews are manual—no scheduler, MCP setup, runtime tool, model switching, or automatic publication is added. Approval gates are skill instructions, not a code-enforced security boundary.

### Supacode workflow skill

- `skills/supacode-workflow/SKILL.md` supplements the upstream `supacode-cli` skill with pane-placement guidance: **right → `-d h`**, **below → `-d v`**. It also covers explicit resource targeting and distinguishes successful pane creation from verified placement/application startup.
- Use `/skill:supacode-workflow <request>` or ask naturally to open a pane. The existing package skill-directory registration includes it; use `/reload` after adding or changing it. Supacode CLI access is required; install the upstream `supacode-cli` skill separately for its full command reference. If that skill is unavailable, the companion directs agents to inspect CLI help.
- To share just this guidance, copy the entire `skills/supacode-workflow/` directory into a supported skills location, such as `~/.pi/agent/skills/`. No machine-specific paths or upstream skill edits are required. These instructions do not add a runtime extension or open panes automatically.

### Hunk helpers (separate CLI)

- `extensions/hunk/collapse-files.ts` adds **Z** (Shift+Z) and **Extensions → Toggle file collapse** to Hunk 0.23.0. Collapsed files keep their header/sidebar entry and show a compact summary; expanding restores raw diff. Visible inline notes can require raw rendering.
- Load explicitly with `hunk diff --extension ./extensions/hunk/collapse-files.ts`. This is not registered with Pi and makes no global config changes. See [Hunk file collapse](docs/hunk-collapse-files.md).

### Theme

- `themes/dracula-pro.json` registers the local Dracula Pro theme resources and references Pi's published theme schema. The palette is unchanged.

## Structure

```text
extensions/
  safety/          dangerous operation confirmations
  usage/           token/cost ledger and /usage command
  skills/          skill read tracking and skill update flows
  ui/              status line, response timing, ask_user UI tool, /pretty formatters
  hunk/            explicitly loaded Hunk CLI extensions (not Pi extensions)
  productivity/    PR lookup, context filtering, local sharing, session helpers, todos, roadmap writer
  coordination/    explicit team enrollment, automatic messaging, inbox/status widget
src/coordination/  local SQLite broker, socket protocol/client, delivery adapter
src/shared/        shared implementation helpers used by extensions
skills/            agent workflows shipped by this package
themes/            Pi themes shipped by this package
docs/              design notes and user-facing docs
mac/               Pise macOS app shell and TCA-powered PiseKit Swift package
```

## Development

```bash
npm install
npm run typecheck
npm run test
npm run validate
```

## Runtime data

Runtime ledgers and local Pi files are intentionally not committed. Usage and skill-read ledgers are written under `~/.pi/agent/` by the relevant extensions. The coordination broker stores its private database, socket, and control credential under `<Pi user directory>/coordination/`; see the coordination guide before backup, cleanup, or deletion.
