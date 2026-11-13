---
name: supacode-workflow
description: Companion guidance for Supacode CLI pane placement, command submission, and safe terminal launches. Use alongside supacode-cli when opening or splitting panes, starting interactive sessions, or recovering a pasted but unsubmitted shell command.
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
- Confirm the pane's starting directory is the requested repository. Launch directly when it is already correct; do not prepend an unnecessary `cd` or shell wrapper. If a directory change is needed, make it explicit and safely quoted. Quote arguments as data; do not interpolate untrusted text into shell commands.
- Launch interactive TUIs in the new terminal through Supacode, not in the coding agent's command runner or a pipe. Do not send commands to a terminal already running a TUI.
- Honor requests to preserve focus using `--background` where supported.

## Separate command delivery, submission, and startup

A command supplied through `-i` can remain pasted but unsubmitted in the shell. An embedded newline in pasted input is not a reliable separate Return keystroke. Treat delivery, submission, and application startup as distinct states; changing a shell variable or repeatedly repasting the command does not establish submission.

If startup is not observed:

1. Inspect the captured target surface before sending more input. Establish that the foreground is still the shell and the complete, expected launch command is awaiting submission—not a continuation prompt, a starting process, or an already-running TUI. If state or input ownership is uncertain, report the gap rather than guessing.
2. Locate Supacode's bundled `zmx` terminal transport from the current installation and inspect its help. Use its `list` and `history` commands to verify the session corresponding to the captured surface; do not guess its name or reuse the caller's `$ZMX_SESSION` for a newly created pane.
3. For a confirmed unsubmitted command, send **one** Return through the verified transport, then inspect fresh output/process state:

   ```bash
   # Both variables must already identify the verified executable and target session.
   printf '\r' | "$ZMX_BIN" send "$VERIFIED_ZMX_SESSION"
   ```

   `zmx send` sends raw input without automatically appending Return. Here the pipe feeds the transport, not the interactive application's stdin. Successful transport delivery is not proof of application startup.
4. Verify the intended application actually started. For Pi forks, check distinct session identities and the expected parent; for a team, verify enrollment with `team_status` or the team widget. Pane creation, command delivery, and a running Pi process alone do not prove team enrollment.

Do not blindly send more Returns, repaste the launch, or recreate panes while execution is uncertain. Use the existing terminal transport before pursuing Apple Events permissions or GUI keyboard automation for ordinary shell submission. If the transport or target cannot be verified, report that specific limitation. Do not create extra panes or processes just to test recovery without authorization.

### Example: last commit in Hunk to the right

When the user explicitly asks for the current repository's last commit in a new right-hand pane, use this pattern after confirming `hunk` is available, both calling-session IDs are known, and the new pane will start in the requested repository:

```bash
LAUNCH='hunk show HEAD'
SPLIT_ID=$(supacode surface split \
  -t "$SUPACODE_TAB_ID" -s "$SUPACODE_SURFACE_ID" \
  -d h -i "$LAUNCH") || exit 1
printf 'Created Hunk surface: %s\n' "$SPLIT_ID"
```

No `cd` is needed for the confirmed starting directory. `hunk show HEAD` reviews the latest commit; plain `hunk diff` reviews working-tree changes instead. Follow available Hunk guidance before using unfamiliar Hunk options. If the command remains awaiting submission, use the verified Return recovery above rather than launching it again.

## Report only what was checked

A successful split command and returned UUID establish resource creation, not pane geometry, command submission, successful application startup, or team enrollment. Verify placement and application state through available evidence when practical; otherwise distinguish what was created, delivered, submitted, and actually started, and state what remains unverified.

If the user reports incorrect placement, acknowledge it and explain the direction used. Do not close, recreate, or rearrange their panes without approval.
