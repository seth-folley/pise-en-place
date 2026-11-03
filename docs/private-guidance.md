# Private Project Guidance and Skills

The context filter extension supports per-project private guidance and skill assignments. Keep these files outside your repository to avoid committing them.

## Configuration

Create `~/.pi/agent/projects.json` with a top-level object keyed by normalized Git remote ID:

```json
{
  "github.com:owner/repo": {
    "additional_guidance": "~/.pi/agent/project-guidance/owner-repo.md",
    "additional_skills": [
      "~/.pi/project-skills/repo-workflow",
      "~/.pi/project-skills/shared-tools/SKILL.md"
    ]
  }
}
```

For optional editor validation, select `docs/schemas/projects.schema.json` as described in [configuration schemas](configuration-validation.md). It checks structure only; it does not read guidance files or verify paths.

### Project key format

The project key is a normalized Git remote origin URL, e.g. `github.com:owner/repo`. This is the same ID shown by the `/context` command.

### `additional_guidance` field

- **Type:** non-empty string
- **Value:** path to a private Markdown or instructions file
- `~` is expanded to your home directory
- Relative paths are not recommended; use absolute paths or `~`-prefixed paths

### `additional_skills` field

- **Type:** array of non-empty string paths; omitted or `[]` adds no skills
- Each path may point to a skill file, a directory containing `SKILL.md`, or a collection of skill directories
- `~` is expanded; relative paths resolve from the agent directory containing `projects.json` (normally `~/.pi/agent`), not from the worktree
- Only the entry matching the current normalized Git remote ID is used, including across worktrees
- Assignments supplement normal skills through Pi's native resource discovery; names, descriptions, lazy instruction loading, and `/skill:name` commands work normally
- Pi deduplicates identical files and reports name collisions; an already-discovered normal skill wins over an added skill with the same name
- Existing project skill ignore rules still hide assigned skills and block their explicit commands and direct file access, unless session skill blocking is disabled
- Invalid entries are reported without preventing other valid entries or guidance from loading

**Store project-only skills outside auto-discovered global roots** such as `~/.pi/agent/skills/` and `~/.agents/skills/`. For example, `~/.pi/project-skills/` is a suitable private storage location. Assigning a skill here does not remove it from any other discovery source and is not a filesystem security boundary.

Assignments and skill metadata load at startup and on `/reload`. After editing `additional_skills` or a skill's metadata, run `/reload`. Guidance retains its per-run refresh behavior below. No directories or configuration files are created automatically.

## Verification

Run `/context` to see the private guidance status. It shows one of:

- **Active:** the project key and resolved file path
- **Inactive:** no `additional_guidance` configured for this project
- **Error:** a validation or file-read error message

`/context` also shows additional skill paths and validation/discovery errors from startup or the last reload. Pi's regular resource diagnostics report skill-name collisions with other loaded skills.

Private guidance is re-evaluated at the start of each new agent run, including automatic team wakeups on Pi 1.2. Edits to `projects.json` or the guidance file take effect on the next run. Tool follow-ups within an already-started run keep that run's injected guidance.

Automatic-wakeup integration is covered with synthetic projects and the real context extension in `tests/coordination/automation-sdk.test.ts`. Assertions inspect provider-boundary requests, prove per-project isolation and no duplicated guidance, and check that coordination does not automatically copy guidance into broker messages. This is not a guarantee that a model will never explicitly reproduce private instructions.

## Errors

If `projects.json` is malformed or the guidance file is missing, the error is reported in `/context` and shown via a notification at most once per distinct guidance error per session. Additional skill configuration/discovery errors are reported in `/context` and notified at startup or reload; Pi also reports its normal skill diagnostics. Guidance and skill fields validate independently.
