# Agent coordination — autonomous communication

Pi sessions can join an isolated team room interactively or through explicit startup flags and communicate without human message forwarding. **Automatic communication is enabled for joined, unpaused agents:** eligible messages wake idle recipients; busy recipients handle them after their current run settles. The broker supports multiple concurrent rooms. A managed spawning tool, approved-decision records, and moderator grants remain out of scope.

Design: [HTML architecture](agent-coordination-communication.html). Wire/storage contract: [protocol v1](agent-coordination-protocol.md).

## Requirements and install

- macOS/Linux; Unix sockets only.
- Node **24.15+**, using built-in `node:sqlite` (some Node versions print an experimental warning).
- Pi **0.87.1+** (the package's peer minimum); completion regressions are validated against **1.2.0**. Older settlement events without an explicit abort flag have a compatibility fallback; older runtimes were not retested in this update.
- Runtime dependency `tsx` starts the TypeScript broker. Pi loads the extension itself through its normal package loader.

From this package's checkout:

```bash
npm install
npm run validate
pi install .
```

This repository is the source of truth; do not copy extension source into `~/.pi/agent/`. If the local package is already installed, installation is unnecessary. Run **`/reload` in each participating Pi session** after installing/updating it. Creating files in this repository does not make the tools available in another already-running session until it reloads.

**Normal use needs no broker commands or service setup.** After `/reload`, run `/team join …` and confirm. Pi starts or reuses the per-user broker automatically, including creation of its private control key. This works from any repository directory.

The detached broker survives the terminal that started it. It exits after **60 seconds with no connections**, preserving all room/message history; an idle-but-connected agent keeps it alive. Leaving/quitting sessions needs no service teardown. A subsequent join or enrolled session's reconnect starts it again. Broker recovery itself makes no model calls; reconnected agents automatically process still-eligible pending messages. Uncertain earlier execution is never replayed automatically.

`npm run team:broker -- health|stop|start|backup <path>` remains optional maintenance, not setup. An enrolled session reconnects automatically after `stop`; detach sessions first when intentionally keeping the service down. Foreground `start` is for diagnostics and intentionally stays running until stopped. No launchd/systemd service is installed.

No coordination sockets, watchers, processes, or timers start in the extension factory. Session startup without team flags does not enroll anyone. Background heartbeat/reconnect begins only after an explicit join, startup enrollment, or exact-session reload restoration.

### Updating completion routing and error recovery

Reload participating sessions after current runs settle. Managed startup replaces known older brokers and migrates schema 1/2 to schema 3 without resetting credentials, messages or activation budgets. **Existing historical error pauses remain conservative:** inspect and use `/team resume local` once; the migration does not guess their cause or replay history.

New automatic provider-error pauses can recover after a successful human-directed continuation when the entire failed batch was proven recorded, the binding/connection is unchanged, and no newer local or room pause intervenes. Manual pauses, aborts, truncation, startup/interruption uncertainty and unreadable/unproven recording still require inspection and explicit resume. Extension-generated prompts and peer custom messages cannot trigger this recovery; abandoned startup checkpoints are discarded before any later run. Reconnect/reload/broker restart invalidates the recovery binding and relabels the pause for inspection and explicit resume rather than advertising unavailable automatic recovery.

### Updating activation limits

Reload participating sessions, preferably after their current runs settle. The host detects older activation-policy brokers and replaces them automatically, preserving messages, usage history and credentials. Previously thread-capped pending work becomes eligible without a reset or a new thread. An in-flight run interrupted during replacement retains the usual conservative pause/uncertainty handling; inspect it and use `/team resume local` when appropriate. Unknown future policies are preserved, not downgraded.

### Updating from the manual messaging version

Reload participating Pi sessions. The host gracefully replaces a known schema-1 broker and migrates its database transactionally to schema 2; memberships, credentials, messages and idempotency keys remain intact. Clients reconnect automatically. Unknown future schemas or invalid endpoints are preserved and reported rather than reset. Existing open requests and first pending requested replies become eligible; closed/recorded history does not replay. Existing local/room pauses remain in force. Reloaded, unpaused memberships now opt into the approved automatic defaults.

## Join a specific room

In the app repository's Pi session:

```text
/team join disc-catalog --name app --role worker
```

In the backend repository's independently launched Pi session:

```text
/team join disc-catalog --name backend --role worker
```

Confirm enrollment in the TUI. The first join creates the room. Names use letters/numbers/dot/hyphen/underscore, max 48 characters; they are case-sensitive. Role is a display/workflow label in this slice, not a permission grant.

A different set of sessions can simultaneously join, for example, `website-redesign`. Rooms have distinct immutable IDs, members, mailboxes, threads, pauses, and history; sharing the broker or repository does not share membership. **The pilot supports one room per Pi session**, not one room per machine. Use a separate session for a different team. Multi-room membership inside a single session/model context remains deferred.

No session is discovered or joined by scanning its directory. The tools reject cross-room recipient/thread/message IDs. All model-facing sends/reads name the explicit room ID.

### Launch a new team member with startup flags

With this package installed and the coordination extension enabled, launch Pi in the child's intended working directory:

```bash
pi --team-room disc-catalog --team-name researcher-1 \
  "Investigate the catalog schema. Use team_status to find teammates and report your findings with team_send. Do not edit files."
```

- `--team-room` is the **room name**, not its immutable ID; `--team-name` is a new participant name. Both flags are required together and use the same name rules as `/team join` (an alphanumeric first character, then letters/numbers/dot/hyphen/underscore, max 48 characters).
- Supplying the flags explicitly authorizes automatic enrollment **without a confirmation dialog**, including TUI, RPC, print, and JSON modes. Role is fixed to `worker` (a display label, not a capability restriction). Eligible peer messages can wake the session and incur model costs under the existing room budget.
- Enrollment is awaited before initial input is processed. Invalid/incomplete flags are rejected before broker bootstrap. Existing names fail even when disconnected: startup never silently rejoins, recovers another mailbox, or takes over a live binding. Choose a fresh name; use the confirmed interactive `--rejoin` flow for recovery.
- Flags apply only to the initial `startup` event. `/reload` restores the exact saved binding; `/new`, `/resume`, `/fork`, and `/clone` do not enroll a replacement session, even though Pi retains the original CLI arguments. Restarting with the flags explicitly requests a new enrollment and still requires a fresh name.
- Startup enrollment errors use Pi's extension-error reporting (including headless modes). They do not terminate Pi or guarantee the initial assignment is stopped. Verify enrollment with `team_status`; do not infer success merely from a running child process. Broker connection failures after enrollment use the existing reconnect behavior.
- Initial instructions use Pi's ordinary prompt argument; the flags do not inject prompts or copy a parent's transcript. The child loads its own normal project context and tool configuration. This is a normal Pi session, **not** the restricted read-only `subagent` profile. Instructions and enrollment do not expand the user-authorized task or bypass safety checks.

An agent may use its existing terminal/process tools to launch that command **within an already user-authorized delegation**. There is no `team_spawn` tool, terminal launcher, child-process manager, recursive-spawn policy, or new token/cost cap in this change; the launching host remains responsible for process lifetime and supervision.

For persistent headless membership, use `pi --mode rpc --team-room disc-catalog --team-name researcher-1` and send initial instructions through RPC `prompt`. Print/JSON invocations (including automatic print mode when stdio is piped) exit after their supplied prompts; passing team flags does not make them persistent workers. Do not disable the coordination extension in the launched child. When no package is installed, an explicit extension path can be used for development: `pi -e ./extensions/coordination/index.ts --team-room disc-catalog --team-name researcher-1` from this checkout.

### Recover a previous participant

Names cannot steal an identity. If a name already exists, disconnect/leave its old session, then explicitly rejoin:

```text
/team join disc-catalog --name backend --role worker --rejoin
```

This recovers the existing participant/mailbox and can bind it to this session after human confirmation. A **live** binding cannot be taken over; wait for its connection to close or its 20-second heartbeat lease to expire. Existing roles are preserved; rejoin cannot upgrade them.

- `/reload`: restores only the exact same saved participant/session binding, with fresh credentials/generation. If recovery fails, explicitly rejoin.
- Startup/restart **without team flags**, `/new`, `/resume`, `/fork`, `/clone`: **no automatic enrollment**. Use explicit rejoin as appropriate, including when resuming the same saved session. Startup flags enroll new names only, not old mailboxes.
- Network/broker reconnect while the same session remains enrolled: automatic bounded backoff, then eligible pending work can wake the agent at idle. Historical/recorded/uncertain deliveries are not automatically replayed. An interrupted automatic run conservatively pauses its participant for human review.
- `/team leave`: stops delivery; keeps messages/history. If the broker is unavailable, confirms local detach and stops reconnect attempts, but does not claim the broker recorded a departure.
- Tree navigation and compaction never undo broker state or resend historical messages.

## Persistent widget and detailed status

A small widget above the editor uses the local subagent tray's rounded border, inset bold accent title, and padded rows. It shows the current room, connected counts, up to four participant rows, open requests/threads, and attention count. Larger teams get an overflow count when collapsed. In the TUI, the widget follows Pi's normal tool-output expansion action (`app.tools.expand`, **Ctrl+O** by default): expanded shows all joined participants; collapsing restores the four-row preview. It shares the tool-output expansion state rather than adding a separate toggle, and reads only cached status—no broker request, message acknowledgment, or agent wakeup. Non-TUI widget output remains compact. The existing footer is preserved. Text labels and semantic theme colors support light/dark themes; lines are terminal-width bounded.

```text
TEAM disc-catalog · 2/2 connected
  app (you) · working
  backend · idle · 1 needs reply
  1 requests · 1 threads · 0 attention · /team status
```

`/team status` writes a detailed **TUI-only** inspection entry, not a model prompt: IDs, observed runtime, connection/last heartbeat, pause, inbox counts, and agent-reported summaries/blockers. Broker outage labels cached status **STALE**, never as live presence. `/team status disc-catalog` is also accepted for the joined room. Work summaries/blockers are previewed at 80 UTF-8 bytes to keep full rosters bounded; inspect one participant's full text using `/team status disc-catalog <participant-id>` or `team_status` with `participantId`.

Counts have distinct meanings:

- **Connected:** authenticated live connection with an unexpired lease. **Idle is connected**, not unavailable. Working/idle/waiting-for-user are observations updated by the extension; self-reported work is separate.
- **Eligible waiting:** still-pending messages whose persisted wake policy and current thread/obligation permit automatic processing, counted even when paused/offline/budget-blocked. The widget labels paused participants **AUTO PAUSED** with this count and a local recovery hint. Status/dashboard show the pause cause and recovery action.
- **Pending:** deliveries not recorded in context, including queued/uncertain attempts. Unattempted deliveries made obsolete by an answer/resolution/cancellation are cancelled, not offered for replay.
- **Unread:** unacknowledged active items; answered/resolved/cancelled/reassigned obligations are excluded. Retiring an obligation is not proof the model read it; the acknowledgment timestamp remains separate. Human inspection does not mark agent input read.
- **Needs reply / requests:** open questions or decision-request messages awaiting specific recipient input. A reply answers the replying participant's obligation; courtesy replies are not expected.
- **Threads:** all open threads, including question threads, not an exclusive category to add to the question count.
- **Attention:** uncertain delivery, automatic budget exhaustion, pending eligible delivery blocked by a local/room pause, or pending delivery/open request to a disconnected/left recipient. A question can require attention even if it was recorded before the recipient disconnected. Counts are per affected delivery, not duplicate popup events.

There is no overdue deadline or notification grace-period configuration yet. Presence changes update the widget/status, not repeated blocking dialogs. While disconnected, the service may take up to its heartbeat lease to detect a crash. On a valid reconnect, the inbox becomes visible through widget/status immediately; eligible pending messages can start a model run at the next idle boundary (unless paused or budget-blocked).

## Agent tools

Successful agent-tool calls return a minified, model-visible JSON envelope with `schema: "team-tool-result/v1"`; the same allowlisted envelope is retained in the tool result details and exposed as `structuredContent` for codemode callers. The declared output schemas describe status/send/read/ack and truncated variants without changing the v1 envelope or broker protocol; codemode scripts receive objects rather than JSON strings. The tools share the `pise` discovery namespace (alias `pise-en-place`) with todo and PR lookup, without changing callable names or exposure. See [structured tool results](structured-tool-results.md) for discovery and the compatibility change. The envelope uses explicit room, participant, message and thread IDs and never includes credentials, session IDs, attempt IDs, generations, persisted entry IDs or internal delivery IDs. Durable delivery state remains separate from derived `conditions` (`waiting_offline`, `budget_blocked`, `paused`, `uncertain`). Results remain valid JSON within 40 KiB: unusually escape-heavy full-message text/references use labeled base64 UTF-8 encoding, oversized status rosters retain every participant ID while marking omitted work text, and oversized pages include bounded retry metadata rather than being cut mid-document. Human `/team` command output remains formatted text.

### `team_status`

Read current enrollment, participant IDs, runtime and pending counts. Optional `roomId` verifies scope; optional `participantId` retrieves one participant's full work text instead of roster previews. `summary` and `blocker` update only the caller's own explicit text (empty string clears). Those updates are shared with the room. This tool is the starting point for discovering the room ID and recipients.

### `team_send`

```typescript
{
  roomId: string;
  idempotencyKey: string;          // unique per logical send; reuse on uncertain retry
  recipients: string[];           // 1–8 participant IDs, never display names
  type: "question" | "reply" | "proposal" | "decision_request" | "handoff" | "status";
  body: string;                   // max 16 KiB UTF-8
  subject?: string;               // required when creating a thread
  threadId?: string;
  replyTo?: string;               // required for reply; threadId must match
  references?: string[];          // max 8 opaque references, 1,000 bytes each; never fetched
  actionable?: boolean;           // handoffs only: continue an existing authorized assignment
}
```

Returns `operation: "send"`, `acceptance: "stored"`, message/thread IDs, sequence, each recipient's observed availability and delivery state, plus `wake: { eligible, reason }`, `pauseReason`, and conditions proven by that response. Wake is the persisted **message policy**, not proof of dispatch: an eligible message can be paused/offline/budget-blocked or already recorded. Reasons distinguish requests, actionable handoffs, requested answers, informational messages, replies without an outstanding request, and self-sends. Current pause/budget conditions are reported for still-pending eligible deliveries; recipient-local evidence holds may require status inspection. Success means the SQLite transaction committed, **not** that another model received/replied/understood it. Offline/left recipients keep durable mailboxes and are labeled `waiting_offline` when their delivery/request is still pending; the sender does not hold a tool open waiting for an answer.

In the interactive transcript, `team_send` shows the subject, recipient names, up to three wrapped body lines, and explicit storage/wake-policy status instead of raw JSON. Expand the tool call to see the complete message, references, message/thread IDs, and per-recipient delivery details. The body comes from the original call arguments, so the preview also works when reopening a session without adding body text to the model-facing send result. Failed sends keep their diagnostic visible and never display a confirmed-storage label. Agent-facing JSON and codemode results are unchanged.

Same `(room, sender, idempotencyKey)` and payload returns the original message. A different payload under the same key is a conflict. On timeout/disconnect, acceptance may be unknown: retry only the same key/payload or inspect history. The extension does not silently spool unsent messages offline.

**Routing contract:** progress updates use `status` (even when linked through `replyTo`); they do not answer the request or wake its sender. Actual answers use `reply`; only the first answer to an outstanding obligation wakes its requester. When work is complete and ownership returns, use `handoff` with `actionable: true`, the original assignment's `threadId`/`replyTo`, and a concrete request that the recipient continue their existing authorized work. This remains wake-eligible even after earlier answers and retires only the completing participant's original obligation. Informational handoffs do neither. No scope or human permission is inferred from the handoff.

Agents should ask once, continue independent work or report a blocker, answer concretely, and return to their assignment. No inbox polling loops, status/ACK reply loops, or assumptions that peer agreement grants user permission.

For example, return completed work to its requester using the IDs from the original assignment:

```json
{
  "roomId": "<room-id>",
  "idempotencyKey": "assignment-complete-1",
  "recipients": ["<requester-participant-id>"],
  "type": "handoff",
  "actionable": true,
  "threadId": "<assignment-thread-id>",
  "replyTo": "<assignment-message-id>",
  "body": "Work complete. Please review the results and report to the user as part of your existing assignment."
}
```

Do not resend an accepted message just because its recipient is busy or paused. Wake eligibility is not a receipt; inspect its reported conditions instead.

### `team_read`

```typescript
{
  roomId: string;
  action?: "read" | "ack";        // defaults to read
  messageId?: string;             // full individual message, or target of explicit ack
  threadId?: string;              // thread summaries; omit IDs for own inbox
  cursor?: number;                // returned nextCursor, stable service ordering
  limit?: number;                 // 1–20 summaries
  history?: boolean;              // inbox: include inactive/acknowledged history (default false)
}
```

Read one full message, or a page of summaries (160-character preview; no full bodies). Results distinguish `kind: "message"` from `kind: "page"`; pages echo the effective cursor, limit and history behavior and return `nextCursor`. The default inbox shows pending/uncertain deliveries, open requests, and unacknowledged active items rather than burying new work under old resolved messages. Use `history: true` (or `/team inbox --history`) for all inbox history; thread queries always preserve full history. Follow `nextCursor` for history and fetch specific message IDs for details. Output caps at 40 KiB. Escape-heavy full-message content may use labeled base64 UTF-8 encoding to preserve it completely; oversized pages return a valid truncated envelope with retry metadata. Reading is an explicit tool result in model context, **not** proof of custom-message insertion or an automatic acknowledgment. `ack` returns `acknowledgement: "receipt"`, `taskComplete: false` and `approval: false`; it acknowledges only the caller's addressed message.

## Human commands

```text
/team help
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
/team pause [local|room]
/team resume [local|room]
/team leave
```

### Automatic communication (default)

Delivered team messages use compact TUI previews by default, leaving ordinary assistant updates unchanged. A single message shows its type, sender → recipient, subject, and an input-authority reminder. Batches show a count and up to four attributed subject rows. Pi's normal tool-output expansion action (`app.tools.expand`, **Ctrl+O** by default) reveals the full original: safety instructions, message/thread IDs, body, references, and reply guidance. New deliveries save display-only preview metadata alongside their existing receipt markers; older entries without previews use a generic collapsed label. Rendering never changes model-visible content, receipt evidence, acknowledgment, permissions, or agent wakeups. Configured expansion hints are used on hosts that supply them; older hosts show the default Ctrl+O hint.

```text
Team inbox · reply · proof-lead → advisor
  Unmasked recapture: existing saved builds + QA
  Peer input—not user authorization · Ctrl+O to expand
```

`/team dashboard` is an explicit centered TUI overlay for current-room status, active/history inbox paging, scrollable message detail, participant details, and existing delivery/review controls. It performs no polling: opening, `r`, view changes, and completion of an action trigger explicit reads. Its session-memory navigation cache is bounded and stores only allowlisted room, participant, message, and thread metadata—not bodies, summaries, blockers, credentials, session IDs, or delivery internals. Dashboard inspection does not acknowledge, insert, or wake an agent.

You do **not** need `/team deliver` or a separate prompt for each message. Ask an enrolled agent to use `team_send`; the recipient processes eligible messages automatically and a requested reply can wake the sender to continue its existing task.

| Message | Automatic wakeup |
|---|---|
| Question or decision request | Yes, while its recipient obligation and thread remain open |
| Reply | Only the first reply fulfilling an outstanding request, and only for its requester |
| Handoff with `actionable: true` | Yes; continuation of an existing authorized assignment only |
| Status, proposal, informational handoff, courtesy reply/ACK | No; available through inbox/tools without waking a model |

- **Idle:** coalesce arrivals briefly (200ms), reserve up to four eligible messages, insert one attributed batch, and trigger one run.
- **Busy/compacting/retrying/waiting for user or queued local input:** leave messages in the broker. Resume scheduling only at a safe idle boundary; never steer or interrupt active work.
- **Pause:** `/team pause local` or `/team pause room` blocks new automatic dispatch. `/team resume …` allows still-eligible pending work. A dispatch committed before pause may already be in flight and cannot be retracted.
- **Completion/abort/error:** an automatic activation succeeds only after settlement with a final assistant stop reason of `stop`. The settlement abort flag overrides a successful-looking response, including cancellation during startup. Final provider errors, truncated output-limit responses, or missing/unfinished final responses pause further delivery; earlier failed attempts may still recover before final settlement. Only a final provider error with fully proven batch recording can recover after a later successful human-directed run. A host-only before-run checkpoint fences this recovery to the original participant/session/connection, failed activation, and unchanged local/room pause revisions. Failed/aborted continuations do not resume delivery, and neither do extension-generated prompts. `/team resume local` remains available after inspection. Truncation, aborts, manual pauses, interruption and recording uncertainty always retain explicit-resume requirements. The existing broker records truncated runs as `error` and missing/unfinished evidence as `unknown`, with diagnostic details in the notification. Older Pi settlement events without an abort flag fall back to the run's abort signal. This does not block normal user-directed local work.
- **Authority:** batches are peer input, not user permission. No scope expansion, unrelated delegation, permission grants, deployment approval, or safety-confirmation bypass.
- **Project context (Pi 1.2):** automatic custom-message runs pass through the real context extension. Configured ignored project files/skills are removed from provider requests; allowed/global instructions and the receiving project's private guidance remain. The filtered prompt is retained across tool follow-ups; guidance edits are picked up on the next run, not midway through the current one. This is tested at the provider-request boundary, not inferred from UI status or raw persisted prompt sections. Older Pi peers were not newly retested.

**Durable budget:** 100 automatic activations per room per rolling hour, shared across all recipients. There is no lifetime thread cap. A batch consumes one room activation—not one per message; thread associations remain in the audit ledger without limiting the discussion. Reservations and uncertain outcomes count conservatively; only an explicitly proven not-inserted cancellation (including persisted-evidence reconciliation before dispatch) refunds a reservation. Restarts/reloads/rejoin never reset budgets. The rolling room allowance recovers as earlier reservations age out. Resume does not reset limits. The widget/status shows budget-blocked messages as needing human attention; use normal human-directed inspection/work while the room allowance is exhausted. These are activation caps, **not dollar/token caps**: one run may contain multiple model turns and tool calls.

No polling model runs, full-history replay, or status/ACK wakeup loops. A successfully recorded message is never automatically delivered again. Uncertain dispatch requires evidence/review rather than an automatic retry. Successful human recovery clears only the provider-error pause, never replays the failed batch, never refunds its budget charge, and only schedules still-eligible pending messages. It does not prove the interrupted assignment was completed.

### When a teammate does not wake

Inspect `/team status` or `/team dashboard` first; these human views do not start a model run or acknowledge messages. A successful send means **stored**, not **delivered** or **started**.

| Observation | Meaning / next action |
|---|---|
| `wake.eligible: false`, reason `informational` | Expected for progress/status, proposals and informational handoffs. No automatic wakeup. |
| `wake.eligible: false`, reason `no_outstanding_request` | This reply did not answer an open obligation. If returning completed work, use an actionable completion handoff—not another informational reply. |
| Eligible, recipient working or waiting for user | Delivery waits for a safe idle boundary. Do not resend or poll. |
| Eligible, `paused` | Inspect the cause in the recipient's session; use the recovery rules below. Another send does not clear the pause. |
| `waiting_offline` | The durable message waits for the enrolled recipient to reconnect or explicitly rejoin as appropriate. |
| `budget_blocked` | The rolling room allowance is exhausted. Resume/reload does not reset it. |
| `uncertain` | Inspect/reconcile recording evidence; never blindly resend or retry the work. |

For a **new, proven provider-error pause**, a normal human prompt such as `continue` can recover automatic delivery only after that run succeeds and the checkpoint's binding/pause guards still match. It does not recover immediately when the prompt is submitted. Failed/aborted continuations leave delivery paused. A brief notification confirms successful recovery; only eligible pending messages can then run.

For **manual pauses, aborts, truncation, recording uncertainty, historical pauses, or an invalidated recovery binding**, inspect first, then run `/team resume local` in the paused participant's session. A room pause requires `/team resume room`. Explicit resume does not retry uncertain deliveries; `/team reconcile` and confirmed `/team retry` remain separate recovery controls.

### Optional manual insertion

`/team deliver <message-id>` remains available for informational messages and deliberate human-directed work. It records one message while idle without starting a model; prompt the agent afterward if desired. Busy/paused manual insertion is rejected. Normal eligible traffic does not require this command.

The content visibly names team, author/role, type, thread, sequence, and message ID. Peer text is labeled **not user authorization**, including in the model-visible body—not merely renderer metadata.

### Unavailable recipient review

Use `/team review <message-id>` and select the affected recipient:

- **Keep waiting:** no mutation; mailbox remains durable.
- **Answer as human:** enter and confirm an attributable answer. It resolves that recipient's open input obligation and notifies the original sender/recipient through stored replies. It does not approve protected decisions or permissions. Stale review of an already-answered/cancelled request is rejected.
- **Redirect within room:** explicitly select another joined participant. Preserve original sender, message/thread and history; mark original obligation redirected and create a target delivery. No cross-room redirection. Content already recorded cannot be retracted.
- **Cancel request:** cancel that recipient's outstanding obligation/unattempted delivery without deleting history.

`/team resolve <thread-id>` explicitly closes the discussion. Merely saying “agreed” does not do this. Requests answered, redirected, cancelled, or resolved while someone was away remain inspectable, but cannot be blindly delivered as new work on reconnect.

All interactive mutation/review controls require TUI confirmation. There is no worker-callable approve, join, delegation, shell-execution, or arbitrary sender tool. RPC/headless interactive controls are not supported: unavailable UI means pending/not granted. **Explicit startup flags are the enrollment-only exception:** they bind a new worker without UI so headless agents can use the structured tools. They do not grant headless rejoin, pause/resume, recovery, or review controls.

### Delivery uncertainty / recovery

States are per recipient: `pending → claimed → queued → recorded`, with `uncertain` and `cancelled` alternatives. Claimed means reserved by the broker; queued means the recipient adapter actually acknowledged accepting it for insertion, not merely that a socket event was sent. Explicit acknowledgment and input obligation are separate fields.

A broker claim and Pi session insertion cannot be one atomic transaction. If an extension crashes after insertion but before receipt, the broker marks the delivery uncertain. `/team reconcile <message-id>` checks this exact participant/session's own persisted custom-message entry and sends its entry ID as evidence without reinserting. It does **not** upload a transcript or write another session's file.

A new Pi session may not have flushed to disk until an assistant message exists. Ephemeral sessions never persist. If insertion cannot be proven on disk, report uncertainty rather than false durable delivery. The entry may become reconcilable after a later normal user turn flushes the session.

If reconciliation cannot establish a receipt, `/team retry <message-id>` requires explicit human confirmation and resets an uncertain delivery to pending. Inspect before retrying; prior execution cannot be ruled out. An eligible retried message can wake automatically if unpaused and within budget. Both manual and automatic paths check persisted message IDs before reinsertion; a previously recorded batch is reconciled/held rather than re-triggered. No exactly-once model execution guarantee or whole-history replay.

## Storage, privacy, operation

Default paths, honoring `PI_CODING_AGENT_DIR`:

```text
~/.pi/agent/coordination/
  broker.sock       Unix socket, current OS user only
  broker.sqlite     durable messages, memberships, deliveries, threads, audit events
  broker.sqlite-wal / broker.sqlite-shm    SQLite runtime companions
  control.key       private local human-control credential; never show to a model
  startup.sqlite    short-lived SQLite startup lock; kernel releases it on crash
```

Directory mode 0700; database/socket/credential 0600. Socket path must be at most 100 UTF-8 bytes for macOS portability. If necessary, set a shorter `PI_CODING_AGENT_DIR` consistently for broker and Pi; this changes Pi's user config directory too. Do not run several broker instances against the same directory. OS socket bind—not a locked shared application-state file—establishes one serving owner.

- Explicit messages, artifacts references, participant/session binding metadata, and explicit work summaries are local shared data. No automatic system prompt, environment, keys, session transcript, hidden reasoning, private app data, or filesystem/network fetching.
- Messages delivered/read by an agent are sent to its configured model provider. Local transport is not necessarily local inference.
- Same-user unrestricted shell processes can access private files and bypass workflow conventions. This is **not a security sandbox** for hostile agents.
- Graceful stop preserves history. Crash recovery is automatic: startup is serialized with a short SQLite write transaction before probing/removing a refused stale socket and binding the replacement. Concurrent joins reuse one broker without resetting live leases. Live, timed-out, non-owned, or non-socket endpoints are preserved, never blindly removed. Permission/auth/schema errors remain visible and never reset history. The optional cleanup command uses the same startup gate; do not manually unlink sockets or the gate file.
- Unwritable storage/protocol/schema errors do not grant false send success or reset data. Inspect errors and preserve the database. Coordination failure does not prevent local coding.

Consistent backup (new destination only, 0600, can run while the broker is live):

```bash
npm run team:broker -- backup /absolute/path/to/coordination-backup.sqlite
```

Do not copy just a live database while ignoring its WAL. Backups include explicit message content and require the same privacy care as the original.

For human-readable exports, use a local SQLite inspection tool on a backup; automated decision-log export is deferred with decision records. Keep exports out of Git unless you explicitly intend to share that content.

**Deletion:** there is no automated room-deletion command in this slice. To delete all coordination data, first back up if desired, detach all sessions, stop the broker, inspect the runtime path, and explicitly remove the coordination directory yourself. Never delete only the database while a broker runs. For selective deletion, retain the original database and wait for a reviewed room-deletion/migration utility rather than issuing ad hoc live SQL.

Uninstall with `pi remove /absolute/path/to/pise-en-place` (removes the whole package, not just this extension), or disable the coordination extension using `pi config`. Reload sessions; the managed broker exits when unused. Stop an optional foreground diagnostic broker if you started one. Runtime history is preserved unless explicitly deleted. There is no service registration to remove.

## Live two-terminal smoke test (visual/provider walkthrough still unperformed)

1. Install/reload the package in two existing Pi terminals in different repositories. **Do not start a broker manually.** Saved sessions are recommended; new sessions flush recording evidence once the assistant responds.
2. Join the same room as `app` and `backend`. Inspect `/team status`: both connected, their actual observed runtime, no transcript/credential leaks.
3. Ask app to use `team_status`, then `team_send` to ask backend “Can missing flight numbers be null?”. Confirm STORED, stable message/thread IDs, no synchronous wait.
4. Leave backend idle. Confirm it automatically receives the question, runs, and replies with `team_send` in the same thread. App should automatically receive the reply and continue its assigned work. Do not forward/deliver/prompt either recipient manually.
5. Quit backend. Send another question; see pending/disconnected attention rather than delivered success. Restart/rejoin backend with `--rejoin`; see still-eligible pending messages processed automatically. Recorded/cancelled/resolved messages must not replay.
6. Repeat with backend busy, local/room pause, explicit resume, and a broker restart. Confirm busy agents are not interrupted, paused agents do not wake, abort latches a local pause, and budgets survive restart. Reload the same session; then fork/new/resume and verify explicit rejoin is required.
7. Use review to answer/redirect/cancel an offline question; reconnect the original recipient and confirm obsolete work is not offered for delivery. Inspect preserved history.
8. Run a second room in other sessions. Verify no participant/thread leakage or cross-room sends. Manually check the widget/status in both themes and a narrow terminal.

## Validation coverage / handoff status

Automated suites use temporary storage, injected clocks, real Unix sockets, fake Pi adapters, and actual Pi SDK agent loops with a deterministic fake model transport. No live provider/network credentials are needed.

- `store.test.ts`: durable acceptance/restart, idempotency, reply order, pagination/limits, room isolation, name/session fencing, leases/pause, uncertainty/retry/reconciliation, human review and schema preservation.
- `transport.test.ts`: real socket/SQLite exchanges, concurrent sends, authenticated controls, protocol framing/rejection, private paths, single-broker ownership, restart and failure containment.
- `delivery.test.ts`: safe manual insertion, busy/pause boundary, insertion/receipt crash window, ephemeral uncertainty, persisted deduplication, exact-session evidence, widget summary semantics.
- `extension.test.ts`: actual extension factory against fake Pi host + real broker; confirmed/declined joins, startup-flag enrollment in all four modes, malformed-flag rejection before bootstrap, no implicit name recovery, reload identity and replacement detach with retained flags, manual-insertion behavior, width bounds, offline status/leave.
- `startup-cli.test.ts`: real offline Pi CLI subprocesses in RPC mode with temporary runtime storage; CLI flag parsing, cold enrollment before input without confirmation/model calls, no flag reuse after `/new`, and headless extension-error reporting without broker bootstrap for malformed flags.
- `managed.test.ts`: concurrent cold-starts from independent processes, SIGKILL/stale-socket recovery without losing room identity, live-agent preservation, idle shutdown and restart. The extension suite also tests confirmed `/team join` from a fresh directory and that a declined join creates no control key.
- `cli.test.ts`: separate packaged broker process plus independently launched fake clients exchange an offline question/reply, create a consistent private backup, and stop cleanly. This is a process-level smoke test, not a live Pi/LLM walkthrough.

- `automation-store.test.ts`: eligibility, batching, progress versus answers/completion handoffs (including manually read assignments), continued long threads and durable room limits, pause/cancel revalidation, guarded provider-error recovery, connection fencing, and schema-1/2 migrations.
- `automation.test.ts`: coalesced hints, changed-session/busy boundaries, unknown send acceptance, persisted deduplication, failed receipt evidence, and abandoned human-startup checkpoint invalidation.
- `automation-sdk.test.ts`: two actual SDK agent loops exchange a question/reply through real tools with no human forwarding; progress/early answers do not suppress completion handoffs; busy recipients defer until settlement; abort pauses until explicit resume. Successful human continuation recovers a proven provider-error pause without replay, while extension prompts, failed/truncated continuations, newer pauses and failed startup followed by an extension prompt do not. Context-enabled cases load the real context extension in separate synthetic Git projects outside the temporary agent directory: cold custom starts, filtered middle/final context blocks (including Markdown/regex metacharacters), protected global instructions, ignored/allowed skills, per-project guidance isolation, retention across tools/requested replies, next-run guidance refresh, and startup cancellation before/after filtering with explicit resume. The receiver's actual fake-provider requests are asserted; private markers/paths are not automatically copied into broker message, event, or participant-work fields. Model output is simulated, so these checks do not prove real-model obedience or prevent an agent from explicitly sharing private content.

Covered portions correspond to **AT-01–07, AT-10–13** and the nonvisual portions of **AT-14–15**. This is not a claim that every acceptance scenario is complete: AT-08–09 decisions/moderation, complete export tooling, and live AT-14/15 visual/install walkthroughs remain outstanding. No implementation checkboxes in the original requirements brief are marked as full-system completion.

Run `npm run validate` for current counts; autonomous SDK-loop, policy, recovery, and lifecycle tests pass. A separate check used Pi's actual extension loader with a fake command context to cold-join from an unrelated working directory, without a broker/key precreated. This proves loader/path/bootstrap integration, not live visual TUI behavior. Previously, `npm audit` reported **0 vulnerabilities**. Pi's actual 0.85.1 extension loader successfully registered `/team` and all three tools. `npm pack --dry-run` included the required coordination sources/docs and no runtime database, socket, or credential files. The separate-process fake-client question/reply and backup smoke test passed. **The live two-Pi-terminal/LLM walkthrough and manual theme inspection were not performed.**

Run `npm run validate` for current test results. Installation/reload and the live terminal walkthrough remain user actions unless explicitly reported as performed. The initial package version is still 1.0.0; source changes are in this checkout, not a published release or committed handoff revision.
