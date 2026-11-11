---
name: supacode-workflow
description: Companion guidance for Supacode CLI pane placement and safe terminal launches. Use alongside supacode-cli whenever opening or splitting panes, especially requests to open a terminal or Hunk diff to the right or below the current pane.
---

# Supacode workflow

Keep this companion separate from the upstream `supacode-cli` skill so upstream updates do not overwrite these workflow clarifications. Do not copy or modify the upstream skill.

## Load the CLI reference

Read the available `supacode-cli` skill before operating Supacode. Resolve it from the current skill catalog rather than assuming a machine-specific install path. Respect disabled-skill restrictions.

If that skill is unavailable, say so and inspect `supacode surface split --help` and the help for any other command needed. If the CLI is unavailable or the current tab/surface cannot be identified, report the limitation rather than guessing targets or installing software.

## Split directions mean pane arrangement

Use the requested placement, not the orientation of the divider:

| User asks for | Direction | Arrangement |
| --- | --- | --- |
| To the right / side by side | `-d h` (`horizontal`) | Panes arranged horizontally |
| Below / stacked | `-d v` (`vertical`) | Panes arranged vertically |

Do **not** translate “vertical divider” into `-d v`: that opens a pane below, not to the right. The below placement was observed with `-d v`; do not describe the right placement as visually verified merely because the inverse flag was used. If an installed version behaves differently, report the discrepancy rather than repeatedly creating test panes.

## Target and launch deliberately

- Creating a pane or starting a process requires user authorization. Do not open extra panes just to test this guidance.
- For “this pane,” identify the calling session's tab and surface. Supacode environment variables describe that session, not a resource created later. If a surface id is missing, use read-only CLI inspection; do not guess between multiple candidates.
- Capture every created tab or surface UUID. Explicitly pass the captured tab/surface IDs when targeting a created resource.
- Keep dependent shell operations in one tool call, or explicitly carry the returned IDs forward. Never rely on shell variables surviving separate tool calls.
- Launch in the requested repository using an explicit, safely quoted working directory. Quote arguments as data; do not interpolate untrusted text into shell commands.
- Launch interactive TUIs in the new terminal through Supacode, not in the coding agent's command runner or a pipe. Do not send commands to a terminal already running a TUI.
- Honor requests to preserve focus using `--background` where supported.

### Example: last commit in Hunk to the right

When the user explicitly asks for the current repository's last commit in a new right-hand pane, use this pattern after confirming `hunk` is available and both calling-session IDs are known:

```bash
REPO_ROOT=$(git rev-parse --show-toplevel) || exit 1
printf -v LAUNCH 'cd %q && hunk show HEAD' "$REPO_ROOT"
SPLIT_ID=$(supacode surface split \
  -t "$SUPACODE_TAB_ID" -s "$SUPACODE_SURFACE_ID" \
  -d h -i "$LAUNCH") || exit 1
printf 'Created Hunk surface: %s\n' "$SPLIT_ID"
```

This is a Bash example (`printf %q` provides shell quoting). `hunk show HEAD` reviews the latest commit; plain `hunk diff` reviews working-tree changes instead. Follow available Hunk guidance before using unfamiliar Hunk options.

## Report only what was checked

A successful split command and returned UUID establish resource creation, not pane geometry or successful application startup. Verify placement and application state through available UI evidence when practical; otherwise state what was requested/launched and what remains unverified.

If the user reports incorrect placement, acknowledge it and explain the direction used. Do not close, recreate, or rearrange their panes without approval.
