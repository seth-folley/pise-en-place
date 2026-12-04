# Orca Review

A local **Review** tab for a captured Git diff. It lists changed files and shows a fixed unified patch with old and new line numbers. You and an agent can leave inline comments and replies without changing Orca’s built-in Source Control view.

## Try it locally

Use Orca Desktop with plugins enabled. From the repository root:

```sh
orca plugin dev load ./orca/plugins/orca-review --json
```

Review the approval prompt and rerun with the `--approve` fingerprint Orca provides. **Notify agent** uses a trusted Node worker with your local account’s access. It reads saved snapshots for the active Git worktree (or its verified Review folder) and uses the Orca CLI to discover, notify, and launch agents. After approval, open the bundled example from this package’s root in a registered Orca worktree (no local changes needed):

```sh
orca file open --path orca/plugins/orca-review/examples/demo.orca-review.json \
  --worktree "path:$PWD" --focus --environment local --json
```

## Open a review from Pi

With this Pi package loaded, run `/orca-review` in the worktree to open unstaged tracked edits. For other targets, use `/orca-review --staged`, `/orca-review --base origin/main`, or `/orca-review --pr 123` (a full PR URL works too). Use `/orca-review --help` to see the options. Pi needs Node 22.18+, Git, and the Orca CLI on `PATH`.

The command only opens the diff; it doesn’t ask an agent to review it. For a human-led orientation in Pi, `/pr assist <PR-URL> --orca` instead attempts one pinned, no-fetch capture (including no lazy Git fetches) and may include up to three optional local reading notes before opening. Both commands open an ordinary Review tab in the current Orca worktree. If opening fails, fix the Orca setup and use the reported snapshot path from that worktree rather than recapturing. If the path is outside the checkout, first move the saved snapshot to a safe Git-ignored review directory in that worktree so it can open there.

```sh
root=$(git rev-parse --show-toplevel) &&
  orca file open --path "$snapshot_path" --worktree "path:$root" --focus --environment local --json
```

## Open a review from the shell

For your own changes, use Node 22.18+ and Git:

```sh
root=$(git rev-parse --show-toplevel) &&
  review=$(node ./orca/plugins/orca-review/capture.mts) &&
  printf 'Snapshot saved: %s\n' "$review" &&
  orca file open --path "$review" --worktree "path:$root" --focus --environment local --json
```

The helper uses the Git worktree containing the current directory. To capture another worktree, run the helper by absolute path from that checkout. It prints the absolute snapshot path, but does not open it itself. The scoped open above refuses a private fallback instead of creating a separate folder workspace.

| Capture arguments | What the Review tab shows |
| --- | --- |
| none | Unstaged tracked edits |
| `--staged` | Staged edits |
| `--base origin/main` | Committed changes from the merge base with the selected local ref to local `HEAD` |
| `--pr 123` or `--pr https://github.com/OWNER/REPO/pull/123` | Committed changes from the PR’s merge base to its published head |

Branch and PR snapshots pin the base tip, merge base, and head; they never include staged, unstaged, or untracked edits. Branch capture uses the base ref as it exists locally, so check its freshness first. PR capture requires an authenticated GitHub CLI and a configured GitHub HTTPS or SSH fetch remote for the PR’s base repository. A number uses the GitHub CLI’s default repo; use the full URL if there’s any doubt. If a pinned PR commit is missing, capture fetches it by ID without switching branches, modifying tracking refs or `FETCH_HEAD`, or touching the index or working files. Branch and PR capture require a non-shallow checkout and a single merge base.

The command creates a new local snapshot each time; edits to the working tree do not update an open review. Orca Review skips untracked files, does not show binary contents, and refuses conflicted diffs. Snapshots are limited to 1 MiB and the view shows at most 6,000 rows per file.

## Storage and cleanup

Snapshots saved without a safe Git-ignored worktree location are grouped under `~/.local/share/orca-review/worktrees/<safe-checkout-name>-<16-hex-hash>/`. The hash is based on the canonical checkout path, so same-named worktrees get separate directories. Each private directory has a `worktree.json` with the canonical checkout path and the path and filesystem identity of the Git common directory shared by linked worktrees. A different repository at the same checkout path cannot take over its saved reviews.

All capture paths try `tmp/orca-review/`, then `.tmp/orca-review/`, in the current Git worktree. It writes there only if the file paths are safe and Git already ignores them. Otherwise it saves privately and reports the path without opening a separate project. Snapshots inside a worktree are removed if that checkout is deleted; save a copy elsewhere if you need to keep notes after cleanup.

Existing `.tmp/orca-review/` snapshots stay where they are and can still be opened, edited, and used to notify agents from their worktree. Discovery skips paths reached through symlinks or unsafe shared-writable directories. Nothing is migrated or tracked across moves. If you no longer need a worktree’s private snapshots, verify the old path in `worktree.json` and delete **that one directory** under `worktrees/`. Leave the other worktrees’ directories and their parent alone.

Orca Desktop opens files outside registered worktrees in a folder workspace. For a captured snapshot, **Notify agent** uses that exact Review folder’s metadata to route back to the originating local Git worktree; the origin must still be available in Orca. It does not choose a different Git worktree or use arbitrary folder workspaces.

## Ask an agent in chat

The [`orca-review` skill](../../../skills/orca-review/SKILL.md) lets an agent open a snapshot for you, leave local inline findings, and reply to saved threads. Try “Open PR #123 in Orca Review and leave any callouts inline” or “Let’s discuss my comments in Orca Review.” Pi agents can call `open_orca_review` to capture and open the selected diff in their current worktree. Pi discovers the skill through this package; other Agent Skills-compatible harnesses can load it from the repository and use the shell fallback. **Notify agent** does not require the skill.

## Leave a comment

Click an **old** or **new** line number, write a comment, and select **Add comment**. Save the Orca tab (⌘S on macOS) to write it to the review file. Comments stay with that snapshot. To try commenting on the bundled example, copy it to a scratch folder outside the checkout first.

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

The handoff points the agent to the entire saved snapshot, including the diff and all discussions. It can reply to existing threads or start new ones without editing source or posting on a PR. Comments and replies do not notify an agent by themselves. Orca Review looks for a unique saved snapshot in the current Git worktree’s private directory and its `tmp/orca-review/` and `.tmp/orca-review/` locations. The bundled sample is for trying the editor only. There is no PR export yet.

## Validate

```sh
orca plugin types ./orca/plugins/orca-review --json
npx tsc --noEmit -p ./orca/plugins/orca-review
orca plugin check ./orca/plugins/orca-review --json
npx vitest run tests/orca-review*.test.ts
```
