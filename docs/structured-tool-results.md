# Structured package tool results

The `todo`, `team_status`, `team_send`, `team_read`, and `get_current_branch_pr` tools declare output schemas and return `structuredContent` for Pi codemode scripts. Scripts receive objects instead of parsing human-readable output or JSON strings. This is an agent-facing return-type change, not `/pretty` formatting.

These five tools share the **`pise` discovery namespace**, with **`pise-en-place`** as its alias. Tool names, exposure/activation defaults, ordinary text output, UI renderers/widgets, team authorization, broker protocol, and existing result versions remain unchanged. No new commands/settings, automatic MCP/server access, migration, or runtime data location is introduced. Tested against Pi 1.2; older peers have not been retested.

## Discovery

```js
const group = await describeNamespace("pise-en-place"); // same group as "pise"
const matches = await searchTools("GitHub PR lookup", { namespace: "pise" });
return { tools: group?.tools, matches };
```

`group.tools` contains existing callable tool names, not new wrapper objects or aliases. The SDK also recognizes the normalized alias `pise_en_place`. Call the same methods as before, such as `tools.todo(...)` or `tools.get_current_branch_pr(...)`; `tools.pise` and `tools.pise_en_place` are **not** callable aliases. For membership checks use `"todo" in tools`; reading a missing proxy member can throw even inside `typeof`.

Namespace descriptions/instructions supplement discovery; individual tool descriptions and prompt guidelines remain attached. Discovery sees only tools actually callable in the session. A namespace does not activate unavailable tools, bypass an allowlist, join a room, grant approval, connect a server, or authorize any additional action.

## Todo

```js
const result = await tools.todo({ action: "list" });
if (result.error) throw new Error(result.error);
return result.todos.filter(todo => !todo.done).map(todo => ({ id: todo.id, text: todo.text }));
```

The result is the detached v1 state snapshot, with the separately approved optional `revision` ordering metadata:

```ts
{
  version: 1;
  action: "list" | "add" | "done" | "undone" | "toggle" | "edit" | "remove" | "clear";
  todos: { id: number; text: string; done: boolean }[];
  nextId: number;
  revision?: number;
  error?: string;
}
```

Business errors (missing text/ID, unknown todo) still return the readable error message and an `error` field, without changing them into thrown failures or adding a new success envelope. Scripts must check `error`. Tool IDs must be positive safe integers; strings, fractions, zero, negative, null, and unsafe IDs are rejected before SDK coercion. The raw guard matters because Pi's normal schema conversion can otherwise truncate a fractional ID into a different valid ID. `/todos` command behavior is unchanged.

### Nested persistence correction

Direct todo mutations were already stored in tool-result details. Pi does **not** persist nested tool-result details as separate transcript rows, so todo mutations inside codemode previously disappeared on reopen/branch reconstruction. The original todo/team pilot includes the separately approved targeted fix:

- Successful nested mutations append a `todo-state` v1 entry, as `/todos` commands already do. Direct calls keep details-based persistence without duplicate custom entries.
- New snapshots carry a `revision` counter. Successful tool/command mutations advance it; lists and errors do not. Clearing todos resets IDs but not the counter. Reconstruction ignores lower-revision snapshots, so delayed parallel hooks and later-persisted direct results cannot overwrite newer nested effects or rewind `nextId`, even when `/tree` selects an intermediate codemode result node.
- Historical v1 snapshots without `revision` retain entry-order replay and establish a baseline for future revisions. No historical rewrite or version bump is needed; this additive field is optional in the output schema for compatibility.
- Lists, business-error results, blocked calls, and calls cancelled before execution do not append a state mutation.
- Completed tool effects survive a later failure of the enclosing script. A codemode script is not a transaction and does not roll back completed external tool actions.
- Existing branch-aware reconstruction and renderers continue reading the same v1 formats. Historical entries need no `structuredContent` field to restore state.

## Team

```js
const result = await tools.team_status({});
if ("truncated" in result) return result; // existing guidance/retry metadata
return {
  room: result.room.name,
  participants: result.participants.map(peer => ({ id: peer.id, presence: peer.presence }))
};
```

Only use an explicitly joined room; do not poll or infer permission from presence. This example performs one observation, not a wait/reply loop.

Structured returns are the **same post-sanitization, size-capped object** already encoded in the tool's JSON text and `details`, with `schema: "team-tool-result/v1"`:

| Tool | Result variants |
| --- | --- |
| `team_status` | Status/roster or truncated guidance |
| `team_send` | Durable `acceptance: "stored"`, idempotency key and message/delivery summary, or truncated guidance |
| `team_read` | Page (`items`, `nextCursor`), explicitly fetched full message, receipt-only acknowledgment, or truncated guidance |

The output schemas describe these operation-specific variants, including existing base64 text representations, omission markers, nullable cursors, and truncation/retry metadata. Send/page summaries do not expose full message bodies. Scripts still need to follow `guidance`, handle `truncated`, fetch a message explicitly for its body, and recognize base64-encoded body/reference values when present.

The 40 KiB cap, sanitized strings, roster-preserving omission, encoded full reads, and private-field filtering apply to both return channels. Structured data is not an escape hatch to raw broker objects, credentials, internal session/attempt IDs, or omitted work text. Acknowledgment remains receipt only (`taskComplete: false`, `approval: false`); stored acceptance still does not prove delivery/reply. No peer wakeup or room membership behavior changes.

Team exceptions, invalid arguments, permission denials, and cancellation remain failures through the ordinary nested-tool pipeline; they are not converted into successful-looking result objects. The SDK can reject a call before a tool returns data.

## GitHub PR lookup

```js
const result = await tools.get_current_branch_pr({});
if (!result.found) return { error: result.error };
return { number: result.pr?.number, url: result.pr?.url };
```

The result is the existing lookup details object, with no new envelope:

```ts
{
  found: boolean;
  repositoryRoot?: string;
  branch?: string;
  pr?: { [key: string]: any }; // gh's version-dependent nested JSON
  error?: string;
  stderr?: string;
}
```

`pr` contains the raw metadata requested from `gh`, including fields such as checks, commits and reviews that the readable summary abbreviates. Its nested schema intentionally remains open rather than pretending every GitHub CLI version has identical fields. Repository paths, CLI errors/warnings, and requested PR data are part of the existing details contract; avoid printing or sharing more than needed. This is not a new redaction or nested-data validation layer. The team tools' 40 KiB cap does not apply to PR lookup; the existing CLI timeout/buffer limits and codemode output limits remain unchanged.

PR bodies remain opt-in: `body` is requested only with `includeBody: true`. Requests still use literal subprocess arguments and only read-only `git`/`gh pr view` commands. `found: false` (including repository, branch, lookup and JSON parse failures) remains returned data with `isError: false`, not a newly rejected promise. Check `found` and `error`; do not infer success just because the script continued. Text/progress output, `/pr`, and existing prompt guidelines are unchanged. Looking up a PR never authorizes mutating it.

## Compatibility and validation

Existing codemode callers of these five tools must stop assuming a string or applying `JSON.parse()` to the return value. Other package tools intentionally retain their existing return and exposure contracts: interactive questions, subagents, compaction, and skill-review preview are not widened or converted. Normal model-issued calls retain their readable content; native sessions additionally retain structured results where supported by Pi. Scripts see only their tool's existing public result data. Output schemas declare the contract; they are not a new broker validation layer or a permission mechanism.

Tests use synthetic temporary SDK sessions with fake chat streams and a stub team client, plus existing real-broker suites. They cover object property access/discovery, schema-valid capped/sanitized data, no private broker fields, unchanged business-error behavior, invalid-ID rejection before mutation, policy/membership/broker failure propagation, cancellation before execution, actual session reopen, branch reconstruction, failed enclosing scripts, out-of-order parallel result hooks, mixed direct/nested batches, and actual SDK tree navigation to intermediate results. Namespace tests cover primary/alias/normalized discovery, retained individual guidelines, unchanged callable names and activation, and allowlist-scoped search/description. Fake Git/gh executables exercise actual PR child processes, body opt-in, literal arguments, returned failures, progress and unchanged `/pr` messages. No live provider/GitHub command, user session/ledger/configuration, or existing team room is used.

Run `npm run validate`; focused suites are `tests/todos.test.ts`, `tests/package-tools-sdk.test.ts`, `tests/current-pr.test.ts`, and `tests/coordination/tool-results.test.ts`. Run `/reload` to activate extension changes. The approved E scope is todo/team/PR data returns plus their shared discovery metadata; conversion of the remaining interactive/orchestration/stateful tools is deliberately excluded.
