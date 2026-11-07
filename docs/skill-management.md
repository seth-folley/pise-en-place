# Managed global skills

`/skillz` imports skill payloads, not Pi packages or Claude/Codex plugins. Installing the package does not import any third-party skill automatically.

## Setup

```text
/skillz add https://github.com/DrCatHicks/learning-opportunities
```

1. Choose **Releases** (recommended when a published stable GitHub release exists) or **Branch** (the repository's default branch, recommended when no stable release exists).
2. Choose skills from the exact resolved revision. Nothing starts selected. Nested layouts such as `plugin/skills/name/SKILL.md` work.
3. Review descriptions, source paths, warnings, destinations, and commit; confirm installation.
4. Run `/reload`.

Both selection screens support Escape. Declining final confirmation changes neither installed skills nor the manifest. Temporary source/staging directories are cleaned up. Name collisions, including already loaded user/package skills, fail rather than overwrite. Re-adding a managed skill does not change its policy; use its existing update workflow instead.

The setup flow does not ask for a commit SHA, install plugin metadata, execute hooks/setup scripts, or rewrite compatibility assumptions. Bundled scripts remain inert files until a skill/user explicitly invokes them. Skill instructions can still ask an agent to execute code: review unfamiliar sources before use.

Initial setup accepts credential-free HTTPS Git repository URLs. GitHub published releases are supported; other Git hosts use default-branch tracking. Tags alone are not treated as published releases, and drafts/prereleases are not recommended. GitHub API access uses `GH_TOKEN` or `GITHUB_TOKEN` when present; authentication/rate-limit failures stop setup rather than pretend no releases exist. Git transport is noninteractive and isolated from global/project Git config, so repositories requiring credential helpers or URL rewrites are not supported by this initial setup flow.

## Pins and tracking

The existing `~/.agents/skills/manifest.json` remains the configuration source. A branch-tracked entry looks like:

```json
{
  "name": "learning-opportunities",
  "source": "https://github.com/DrCatHicks/learning-opportunities",
  "skillPath": "learning-opportunities/skills/learning-opportunities",
  "ref": "<full-approved-commit-sha>",
  "tracking": { "kind": "branch", "branch": "main" },
  "enabled": true
}
```

The placeholder must be replaced with an actual full SHA in a real manifest. For release tracking, use `"tracking": { "kind": "release" }` and a `release` object containing `id`, `tag`, `url`, and `notes`. `ref` still holds the approved commit, not the moving tag. Unknown manifest/entry fields and disabled entries are preserved.

- `/skillz check` and startup checks only inspect upstream. They never write pins or install files.
- `/skillz interactive` starts with no updates selected. It displays release notes, up to 30 commit subjects, changed-file summaries, comparison links where available, and moved-tag/divergence warnings. A final confirmation approves exact candidate commits. Review output requires the agent to be idle so it is visible before approval.
- `/skillz update` reinstalls approved commits. It does not fetch a new version as permission to install it. `--respect-interval` honors the existing `.last-update` stamp.
- If upstream advances during approval, the reviewed commit is installed, not the new tip.
- Missing releases or branches produce failures; tracking policies are not silently switched.
- Branch checks notify on repository commit changes, including changes outside the selected skill. Review identifies when the skill directory is unchanged. Before showing review or requesting approval, it verifies that the candidate contains a regular `SKILL.md` at the configured `skillPath`; a missing path fails rather than being reported as unchanged. Paths are repository-relative (for example, `skills/example`, not the installed directory name). Correct stale paths in the manifest and retry; review does not silently relocate skills.

For advanced manual configuration, a full-SHA `ref` with no `tracking` is a fixed pin. Editing a policy is currently a manual manifest operation, not a setup question or new command.

### Existing manifests and external scripts

Legacy version-like `ref` values retain version-tag checking. Because a tag alone cannot prove which commit was previously installed, initial commit migration requires `/skillz interactive`, even when there is no newer tag. The preview explicitly warns about this uncertainty. Approval retains the tag in `ref` and records its immutable `approvedCommit`. Subsequent syncs use that commit; checks can report a retargeted legacy tag. Tracked entries cannot also specify `approvedCommit`: their sole approved pin is `ref`.

`/skillz update` refuses unresolved legacy tags and mutable legacy branch refs. Disabled entries are neither checked nor synced. Missing `ref` values must be corrected explicitly rather than interpreted as permission to install the current branch tip.

Existing `excludePaths` and post-processing rules (`removePaths`, `textReplacements`, `deleteMatchingLines`) remain supported. Glob matching uses minimatch; common Python-style leading `(?i)` deletion patterns are supported. Other Python-only regex features are not translated and may fail validation. Post-processing may not remove/rename the skill's identity. Diffs are retained under `.post-process-diffs` and their paths appear in command output.

The extension no longer invokes `~/.agents/scripts/`. Those files are not modified or removed. Do not keep a separate updater writing this manifest or skill directory: older scripts do not understand the new tracking/approved-commit contract. Stop scheduled legacy updaters before using the new flow. There is no automatic global-script migration.

## Storage, safety, and limits

Defaults and existing overrides:

| Purpose | Default | Override |
|---|---|---|
| Skill payloads | `~/.agents/skills/` | `AGENTS_SKILLS_DIR` |
| Manifest | `<skills-dir>/manifest.json` | `AGENTS_SKILLS_MANIFEST` |
| Post-processing diffs | `<skills-dir>/.post-process-diffs/` | `AGENTS_SKILLS_DIFF_DIR` |
| Optional sync interval | 86400 seconds | `SKILLS_UPDATE_INTERVAL_SECONDS` |

Remote metadata checks time out after 10 seconds; Git fetches after 60 seconds. Payload fetches are shallow. Reviews use a 100-commit history window; unverifiable ancestry is explicitly reported. Discovery is limited to 20,000 repository files and each staged payload to 50 MiB. These are not a hard network/disk quota: Git packfiles are downloaded before payload limits can be checked. Avoid importing untrusted or exceptionally large repositories.

Files are materialized from Git blobs without a working-tree checkout, so repository hooks and checkout filters are not run. Symlinks and submodules inside selected payloads are rejected rather than followed. Repository/plugin metadata and `node_modules` are excluded. Ancestor license/notice files are copied into `.upstream-licenses/` inside each selected skill. Compatibility warnings do not certify that every referenced dependency is available.

All payloads are staged before live writes. Cooperating package operations use `<skills-dir>/.update-lock`. The manifest is rechecked against the reviewed snapshot under the lock. Only selected skills are replaced; ordinary failures restore their prior payloads. The manifest is atomically replaced after payload installation. These are process-interruption safeguards, not a filesystem-wide atomic snapshot or a power-loss durability guarantee. Other processes bypassing this lock can still race with installation.

## Interrupted-install recovery

A retained `.update-lock` blocks later writes. **Do not delete it just because it is old.** First stop/identify any active installer, including external scripts. The lock contains:

- `owner.json`: process ID and start time
- `journal.json`: phase, original target existence, and target paths
- `incoming/`: staged payloads not yet moved live
- `backups/`: original payloads moved out of the way
- `manifest-before.json` and `manifest-after.json`: exact prior/proposed manifest text

If there is no journal yet, live moves have not begun. If the phase is `committed`, the manifest and payload moves completed; verify those files before finishing cleanup.

For a `prepared` transaction, prefer rolling back consistently rather than guessing whether a partly completed install succeeded:

1. For entries with a backup, restore that backup to the target, replacing any newly installed payload.
2. For entries which originally did not exist, a missing `incoming/<name>` indicates the staged payload was moved live; remove that newly installed target. An entry with its incoming payload still present has not been installed.
3. For originally existing entries with no backup, leave the original target in place; if it is missing, stop and investigate instead of deleting anything.
4. Restore the original manifest exactly, or remove it if `manifestExisted` was false. Do not interpret a literal `null` snapshot as an empty manifest.
5. Verify consistency before removing the lock/backups.

If rollback itself failed, or unrelated processes changed these paths, seek assistance with the retained journal before changing anything. Never run automatic age-based lock cleanup. Recovery is intentionally manual in this version; no extra recovery command is added.
