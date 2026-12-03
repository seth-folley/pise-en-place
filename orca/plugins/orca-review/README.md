# Orca Review

A local **Review** tab for a captured Git diff. It lists changed files and shows a fixed unified patch with old and new line numbers. You and an agent can leave inline comments and replies without changing Orca’s built-in Source Control view.

## Try it locally

Use Orca Desktop with plugins enabled. From the repository root:

```sh
orca plugin dev load ./orca/plugins/orca-review --json
```

Review the approval prompt and rerun with the `--approve` fingerprint Orca provides. **Notify agent** uses a trusted Node worker with your local account’s access. It reads saved review snapshots in the active worktree and uses the Orca CLI to discover, notify, and launch agents. After approval, open the bundled example (no local changes needed):

```sh
orca plugin open local.local-review --editor "$PWD/orca/plugins/orca-review/examples/demo.orca-review.json" --json
```

For your own changes, use Node 22.18+ and Git:

```sh
review=$(node ./orca/plugins/orca-review/capture.mts) &&
  orca plugin open local.local-review --editor "$review" --json
```

The helper uses the Git worktree containing the current directory. To capture another worktree, run the helper by absolute path from that checkout and make sure it ignores `.tmp/orca-review/`. The helper refuses to write where the review file could be accidentally tracked.

| Capture arguments | What the Review tab shows |
| --- | --- |
| none | Unstaged tracked edits |
| `--staged` | Staged edits |
| `--base origin/main` | Committed changes from the merge base with the selected local ref to local `HEAD` |
| `--pr 123` or `--pr https://github.com/OWNER/REPO/pull/123` | Committed changes from the PR’s merge base to its published head |

Branch and PR snapshots pin the base tip, merge base, and head; they never include staged, unstaged, or untracked edits. Branch capture uses the base ref as it exists locally, so check its freshness first. PR capture requires an authenticated GitHub CLI and a configured GitHub HTTPS or SSH fetch remote for the PR’s base repository. A number uses the GitHub CLI’s default repo; use the full URL if there’s any doubt. If a pinned PR commit is missing, capture fetches it by ID without switching branches, modifying tracking refs or `FETCH_HEAD`, or touching the index or working files. Branch and PR capture require a non-shallow checkout and a single merge base.

The command creates a new local snapshot each time; edits to the working tree do not update an open review. Orca Review skips untracked files, does not show binary contents, and refuses conflicted diffs. Snapshots are limited to 1 MiB and the view shows at most 6,000 rows per file.

## Ask an agent in chat

The [`orca-review` skill](../../../skills/orca-review/SKILL.md) lets an agent open a snapshot for you, leave local inline findings, and reply to saved threads. Try “Open PR #123 in Orca Review and leave any callouts inline” or “Let’s discuss my comments in Orca Review.” Pi discovers the skill through this package; other Agent Skills-compatible harnesses can load it from the repository. **Notify agent** does not require the skill.

## Leave a comment

Click an **old** or **new** line number, write a comment, and select **Add comment**. Save the Orca tab (⌘S on macOS) to write it to the review file. Comments stay with that snapshot. To try commenting on the bundled example, copy it into an ignored directory first.

An agent can read the snapshot’s JSON to get its full `diffId` and patch, then add a comment even if the review is empty:

```sh
node ./orca/plugins/orca-review/comment.mts "$review" "$diff_id" \
  "src/example.ts" new 42 "This assumes the cache has already been initialized."
```

Use `old` for the original side and `new` for the modified side. The helper requires a visible line on the chosen side and does not change the source files.

## Reply to a thread

Click **Reply** below an inline comment, write a response, and select **Add reply**. Save the tab to write it to the snapshot. Replies share the original comment’s diff line and appear together under it. Existing comments work as thread starters; replies do not create nested threads.

An agent can reply by reading the original comment’s `id` from the snapshot (a starter has no `replyTo`) or from the output of the command that created it:

```sh
node ./orca/plugins/orca-review/comment.mts "$review" "$diff_id" --reply-to "$thread_id" \
  "The retry path handles this already; I’ll add a regression test."
```

Agent messages are written immediately and appear when Orca receives the file update. Save the tab before asking an agent to write; this local tool is not a multi-writer service.

## Notify an agent

Save the Review tab and choose **Notify agent** in the toolbar. You don’t need to start a thread first. Select an open agent in this worktree, or choose an installed agent under **Start a new agent**. Open agents are labeled by Orca tab title when available, plus provider, session type, and status. Matching labels get a short ID; panes sharing a session are numbered if needed. Confirming the latter starts it immediately in this worktree; Orca uses its configured Chat or CLI preference. Existing chats receive a chat message; existing terminal agents receive Orca mail. An accepted notification does not confirm the agent acted on it.

The handoff points the agent to the entire saved snapshot, including the diff and all discussions. It can reply to existing threads or start new ones without editing source or posting on a PR. Comments and replies do not notify an agent by themselves. Orca Review supports notifications for snapshots created with the capture helper in the active local Orca Git worktree; the bundled sample is for trying the editor only. There is no PR export yet.

## Validate

```sh
orca plugin types ./orca/plugins/orca-review --json
npx tsc --noEmit -p ./orca/plugins/orca-review
orca plugin check ./orca/plugins/orca-review --json
npx vitest run tests/orca-review.test.ts tests/orca-review-capture.test.ts tests/orca-review-notify.test.ts
```
