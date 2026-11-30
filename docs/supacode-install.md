# Install Supacode from source on macOS

`supacode-install` builds the latest published stable release of [`supabitapp/supacode`](https://github.com/supabitapp/supacode) in Debug by default. It doesn't need Pi or a Supacode checkout. An optional installer config can select a compatible GitHub fork. It doesn't change `~/.config/supacode` or Sparkle. **Sparkle still supplies upstream binaries, not source upgrades.** Running a Sparkle update over a managed app may leave its bundle no longer matching the installer's receipt.

## Setup

Keep this repository on disk and add its `bin` directory to your `PATH`, or symlink the executable. For example, from the repository root:

```sh
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/bin/supacode-install" "$HOME/.local/bin/supacode-install"
export PATH="$HOME/.local/bin:$PATH"
supacode-install --help
```

Put the `export` in your own shell startup file if desired. Run the command from any directory; keep the rest of the checkout alongside `bin`.

Use a non-root account on macOS with `/usr/bin/python3` (Python 3.9+ from Apple's developer tools) and enough permission and free space to install under `/Applications`. For building, follow the selected release's README: current Xcode with first launch and license complete, its Metal Toolchain, mise on `PATH` with the release's pinned tools installed, and any additional prerequisites reported by upstream `make doctor`. To install the pinned tools, use `mise install` in a trusted checkout of that tag. The installer itself won't run `sudo`, install prerequisites, or fall back to a downloaded app. Restart handoffs require an active GUI login session.

## Install or upgrade

Run `supacode-install --help` for an overview, or `supacode-install check --help`, `supacode-install prepare --help`, and `supacode-install install --help` for command-specific usage. Help exits without running the command.

```sh
supacode-install check            # Compare the verified installed bundle to the latest stable tag
supacode-install prepare          # Build or reuse a verified stage; print its exact ID
supacode-install install STAGE_ID # Offline: no release lookup and no build
```

The destination is `/Applications/supacode.app`, the expected product from the Debug build metadata. An unrelated bundle, release binary, or symlink at that path is not an adoption candidate. If a matching but unmanaged Debug app already exists, the installer asks separately whether to adopt and replace it. Use an interactive terminal to answer this question; neither `--relaunch` nor JSON mode authorizes adoption. If the app is running and you want to adopt it without restarting through the helper, quit it normally first.

Run `supacode-install` with no subcommand to check, prepare, and install as needed. If the target is running, it asks **Quit, install, and reopen? [y/N]** only on a terminal. On decline, without a terminal, or in JSON mode, the target is left alone and the command prints the exact command to resume. You can also quit the app yourself and run the offline install without `--relaunch`.

```sh
supacode-install install STAGE_ID --relaunch
```

This authorizes normal quit and reopening at the installed path. A canceled, refused, or timed-out quit prevents replacement. The helper never force-quits an app. Once acknowledged, the GUI helper can finish even if the originating terminal closes; the acknowledgment is **not** an install success. Read the `Final result` JSON file or `Helper log` printed with the acknowledgment. On failure the helper also attempts a macOS notification. Relaunch doesn't promise that Supacode restores tabs, terminal sessions, or running programs.

## Use a fork (optional)

Create `~/.config/supacode-install/config.json` with the repository you trust (replace `OWNER/REPO`). If `$XDG_CONFIG_HOME` is set to an absolute path, use `$XDG_CONFIG_HOME/supacode-install/config.json` instead.

```json
{
  "repo": "OWNER/REPO"
}
```

If needed, create the config's directory with `mkdir -p -m 700 ~/.config/supacode-install` (or the equivalent under `$XDG_CONFIG_HOME`). The config takes a GitHub `OWNER/REPO`, not a URL or local checkout. Only public repositories that publish a stable `vMAJOR.MINOR.PATCH` release and retain the expected Supacode Debug build setup and app identity are supported. **Preparing a release runs that repository's build scripts.** Use only repositories you trust.

If the new file is absent, the installer still reads the old `~/Library/Application Support/supacode-install/config.json` and prints a migration hint on stderr. Copy the old file to the new location, verify the source with `check`, then remove the old copy if you no longer need it. The installer does not move or overwrite either file. An invalid new file is an error, not a reason to use the old file.

`check`, `prepare`, and the no-subcommand workflow use the selected repository. Check the reported source before preparing. If neither config file exists, the source is upstream. Sources have separate caches and tag pins. An exact stage retains its source and installs offline, independent of the current config. A fork uses the same `/Applications/supacode.app` destination; this is not a side-by-side install. Switching a managed installation to another source (including back to upstream) requires separate interactive consent. `--relaunch` does not authorize a source switch, and JSON mode reports `source_switch_required` rather than prompting.

## JSON callers

Pass `--json` to any invocation for one JSON result on stdout; logs and diagnostics go to stderr. JSON never prompts. Successful `check` returns `up_to_date` or `update_available` with an `installed` object (`managed`, `absent`, or `unmanaged`) and the selected release's `repo`, `tag`, `commit`, and `notes_url`. `prepare` returns `prepared` with a `stage_id` and `reused`. A synchronous install returns `installed`, `up_to_date`, or `recovered`. A running target returns `app_running` with a `resume_command`. A restart returns `handoff_accepted` with `result_file` and `log_file`; wait for the separate result file to know the outcome. Errors have a nonzero exit and a status, with an `error` message where applicable. For example:

```sh
supacode-install --json install STAGE_ID --relaunch
```

## Recovery and storage

- **Build or copy failed:** fix the reported issue and retry. A failed build cannot publish a stage. A failed install doesn't consume its stage.
- **`moved_tag`:** the upstream tag object or commit changed since it was first seen. Investigate the upstream release before trusting it; the installer won't silently move a pin.
- **Interrupted install:** `check` and `prepare` report pending recovery without changing the app. Close the affected app normally if it is running, then retry `install STAGE_ID`. Recovery rolls an uncommitted exchange back or finalizes an already committed receipt. After a `recovered` result, retry again if an install is still needed. Keep the transaction journal and temporary copy if the installer cannot safely decide what to restore.
- **`launch_failed`:** the new app was installed and verified, but reopening failed. Try opening the exact installed path manually. When there was a previous copy, the result includes its `backup_path`. Keep it until the new app is verified; to restore manually, close the target, move the new bundle aside, and move the backup to the original path. The receipt will not mark the restored copy as managed unless its digest still matches. Do not delete a backup or journal while a recovery is pending.

Source and build caches live under `~/Library/Caches/supacode-install/`. Completed stages, tag pins, the installed receipt, transaction state, and helper results live in private `~/Library/Application Support/supacode-install/`. Clearing only the cache while the installer is idle won't invalidate a completed stage. Do not edit or remove stages, receipts, or handoff files while an install may be using them. Large stages are retained for retries and offline installs; when idle and not recovering, you may remove a known unneeded stage directory under `stages/`.

## Verification

From the repository root on a Mac:

```sh
PYTHONPATH=src /usr/bin/python3 -B -m unittest discover -s tests/supacode_installer -v
SUPACODE_INSTALL_GUI_TESTS=1 PYTHONPATH=src /usr/bin/python3 -B -m unittest discover -s tests/supacode_installer -v
```

The default tests use temporary directories and fake build products. The opt-in GUI suite builds signed disposable AppKit fixtures with a distinct bundle identifier under `/private/tmp`, exercises the real GUI launchd and app lifecycle, and cleans them up. It covers quit cancel and timeout, another same-name app at a different URL, a reopened destination, rollback and opening the restored copy, a failed launch with a retained backup, and completion after the invoking process group receives `SIGHUP`. Neither suite uses the actual Supacode destination or installer state.

To repeat the real-release build and isolated **closed-app** install check, run:

```sh
PYTHONPATH=src /usr/bin/python3 -B tests/supacode_installer/verify_upstream.py
```

This resolves the current stable tag, prepares and installs it into a new temporary directory, checks the receipt, and deletes the directory. It doesn't quit or open Supacode. Verified with `v0.11.9` (`39fe93bdfd9ee9507e1669e9cf6e3d7663082ac8`): `make doctor` and the Debug build passed, the staged bundle installed into a disposable destination, and `check` confirmed that it matched the receipt. An in-app-terminal upgrade of a real installation remains a separate manual check requiring explicit consent. Observe terminal/session restoration separately from a successful relaunch.
