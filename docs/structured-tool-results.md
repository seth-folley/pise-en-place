# Structured tool results — todo/team pilot

The `todo`, `team_status`, `team_send`, and `team_read` tools declare output schemas and return `structuredContent` for Pi codemode scripts. Scripts receive objects instead of parsing human-readable output or JSON strings. This is an agent-facing return-type change, not `/pretty` formatting.

The pilot deliberately excludes namespaces/aliases, exposure changes, other package tools, new commands/settings, and automatic MCP/server access. Tool names, ordinary text output, UI renderers/widgets, team authorization, broker protocol, and existing result versions remain unchanged. No migration or new runtime data location is needed. Tested against Pi 1.2; older peers have not been retested.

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

Direct todo mutations were already stored in tool-result details. Pi does **not** persist nested tool-result details as separate transcript rows, so todo mutations inside codemode previously disappeared on reopen/branch reconstruction. This pilot includes the separately approved targeted fix:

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

## Compatibility and validation

Existing codemode callers of these four tools must stop assuming a string or applying `JSON.parse()` to the return value. Text-only tools outside this pilot are unaffected. Normal model-issued calls retain their readable content; native sessions additionally retain structured results where supported by Pi. Scripts see only their tool's existing public result data. Output schemas declare the contract; they are not a new broker validation layer or a permission mechanism.

Tests use synthetic temporary SDK sessions with fake chat streams and a stub team client, plus existing real-broker suites. They cover object property access/discovery, schema-valid capped/sanitized data, no private broker fields, unchanged business-error behavior, invalid-ID rejection before mutation, policy/membership/broker failure propagation, cancellation before execution, actual session reopen, branch reconstruction, failed enclosing scripts, out-of-order parallel result hooks, mixed direct/nested batches, and actual SDK tree navigation to intermediate results. No live provider, user session/ledger/configuration, or existing team room is used.

Run `npm run validate`; focused suites are `tests/todos.test.ts`, `tests/package-tools-sdk.test.ts`, and `tests/coordination/tool-results.test.ts`. Run `/reload` to activate extension changes. Namespaces/aliases and other tools remain deferred until the pilot proves useful.
