# Configuration schemas

Pise ships **editor/CI aids**, not a new runtime configuration gate. Existing readers, merge precedence, defaults, invalid-file fallbacks, and permission decisions are unchanged. No user files are installed, rewritten, scanned, or uploaded by these schemas or tests.

## Pi's published schemas

Use Pi's published URLs for its native configuration. These examples are illustrative, not new package defaults; copy only what you need.

### settings.json (Pi settings only)

```json
{
  "$schema": "https://pi.dev/schemas/settings.schema.json",
  "quietStartup": true,
  "defaultTools": ["+codemode"]
}
```

### models.json

```json
{
  "$schema": "https://pi.dev/schemas/models.schema.json",
  "providers": {
    "example": {
      "baseUrl": "https://example.invalid/v1",
      "api": "openai-completions",
      "apiKey": "${EXAMPLE_API_KEY}",
      "models": [{ "id": "example-model" }]
    }
  }
}
```

This is a placeholder endpoint, not a working provider. Never commit real keys or execute credential commands as part of schema validation. Schema-valid models still need a compatible endpoint, model, and credentials.

### keybindings.json

```json
{
  "$schema": "https://pi.dev/schemas/keybindings.schema.json",
  "app.session.tree": "ctrl+shift+t"
}
```

Pi's theme schema is already referenced by `themes/dracula-pro.json`. Do not substitute a settings schema for models, keybindings, or themes.

## Package schemas

All package schemas live in [`docs/schemas/`](schemas/), which is shipped through the package's existing `docs` inclusion. Their `urn:pise-en-place:schemas:…` IDs identify them; they are **not download URLs**. Select a local file in your editor. No new remote schema host is assumed.

| Schema | Configuration | Coverage |
| --- | --- | --- |
| `settings.schema.json` | Global or project `settings.json` | Pi's published settings plus `contextFileFilter` and `subagents`; unrelated extension keys remain allowed |
| `projects.schema.json` | `<agent-dir>/projects.json` | Project-ID map, optional nonblank `additional_guidance` paths, and `additional_skills` path arrays |
| `safety.schema.json` | `~/.pi/safety.json` | Version 1 and read-only path strings; **not a home-containment or permission check** |
| `autocompact.schema.json` | `<agent-dir>/autocompact.json` | Optional boolean `enabled`, positive safe-integer `ceilingTokens` |
| `usage.schema.json` | Project `.pi/usage.json` | Version 1, optional project attribution and nonblank tags |
| `skill-eval.schema.json` | Authored eval YAML | Export of the existing TypeBox input schema |
| `skill-eval-review-rubric.schema.json` | Authored sibling `.review.yaml` | Export of the existing reviewer-sidecar TypeBox input schema |

`<agent-dir>` normally means `~/.pi/agent`. The safety file intentionally lives one level above it. These are existing runtime locations, not files created by installing the schemas. The authored rubric schema is different from `skills/skill-eval-reviewer/assets/review.schema.json`, which validates generated review output.

The package schemas flag unknown keys **inside their owned objects** to catch spelling mistakes, even where a runtime reader currently ignores them. Validation describes intended authoring, not every value a lenient reader can recover from. Arbitrary project IDs and subagent role keys remain maps. The settings root stays open for Pi and other extensions. Schema defaults are documentation hints; they do not enable features or replace runtime defaults.

### Select a local schema

For manually maintained JSON, replace `/absolute/path/to/pise-en-place` with your checkout or installed package path:

```json
{
  "$schema": "file:///absolute/path/to/pise-en-place/docs/schemas/settings.schema.json",
  "subagents": {
    "defaults": { "model": "provider/model-id", "thinking": "medium" }
  },
  "contextFileFilter": {
    "projects": {
      "github.com:owner/repo": { "scope": "paths", "ignore": ["docs/private/**"] }
    }
  }
}
```

Local file URLs are placeholders, not portable paths to paste unchanged. Encode spaces as `%20` when needed. Pi's published settings schema alone does not validate Pise's extra keys; use the composite package settings schema to check both. Editors may fetch/cache its published Pi `$ref`; CI instead resolves that reference from the pinned installed SDK without network access.

Alternatively, associate files with the local schema using your editor's JSON schema settings. For example, in **editor settings**, not Pi settings:

```json
{
  "json.schemas": [
    {
      "fileMatch": ["/absolute/path/to/agent/autocompact.json"],
      "url": "file:///absolute/path/to/pise-en-place/docs/schemas/autocompact.schema.json"
    }
  ]
}
```

Use exact file associations: do not attach the Pise usage schema to every `usage.json`, or the settings schema to unrelated editor settings. No editor-settings file is installed by this package. Editor support varies.

**Managed writers need associations:** `/autocompact` and usage workspace writers serialize known fields and can remove an inline `$schema`. That existing behavior is unchanged. An editor association remains outside the managed file and survives its rewrite.

### YAML association

The shipped eval and authored-rubric templates start with a YAML-language-server schema comment resolving to the package schema. A copied template's relative reference may no longer point to the package: update the comment to its installed file URL, or use an exact editor association. Do not add a `$schema` YAML field; the existing strict input validators reject it.

For an eval YAML stored elsewhere:

```yaml
# yaml-language-server: $schema=file:///absolute/path/to/pise-en-place/docs/schemas/skill-eval.schema.json
version: 1
name: example
workspace: ../workspace
agent:
  harness: pi
  model: provider/model-id
variants:
  scenario:
    prompt: Explain the relevant code without modifying it.
```

Run the existing `/skill-eval validate <eval.yaml>` for semantic/path checks. Editor validation alone cannot check workspace/file existence, replacement safety, tool/model availability, cross-file variant IDs, duplicate YAML keys, or normalized tool-policy semantics. The schemas do not launch a run, connect MCP/providers, or submit the reviewer sidecar to an evaluated agent.

## Safety and privacy boundaries

- A schema-valid path is **not approved access**. Runtime still expands and normalizes safety roots, rejects out-of-home roots, checks command grammar, and gates mutations. The schema cannot determine a user's home or filesystem/symlink state.
- Private-guidance validation checks structure only, never reads guidance files or proves a file exists. Leave private files out of Git. See [private guidance](private-guidance.md).
- Schema-valid usage attribution does not mutate Git or retroactively change recorded usage. Runtime normalization remains authoritative.
- Authentication files, external skill-manager manifests, runtime ledgers, broker databases, and generated eval evidence formats are outside this schema scope.

## Maintenance and offline checks

Run `npm run validate`. `tests/configuration-schemas.test.ts` compiles the package/native schemas, checks positive/negative cases and documentation examples, compares runtime enums/defaults/accepted examples, and checks that schema annotations do not change parser/error/permission behavior. Only temporary synthetic config files are used. Published schema references resolve from `node_modules/@earendil-works/pi-coding-agent/schemas/`; validation does not fetch remote schemas or execute model/credential commands.

`extensions/evals/skill-eval/config.ts` remains the source of truth for eval/rubric shapes. Exported JSON must exactly equal those schema objects plus `$schema`/`$id`; parity tests fail when they drift. Semantic validation remains in that module. To inspect an updated export without a new package command, run from the repository root:

```bash
npx tsx -e 'import {skillEvalSchema} from "./extensions/evals/skill-eval/config.ts"; console.log(JSON.stringify({$schema:"https://json-schema.org/draft/2020-12/schema",$id:"urn:pise-en-place:schemas:skill-eval",...skillEvalSchema}, null, 2))'
```

For the rubric export use `skillEvalReviewRubricSchema` and ID `urn:pise-en-place:schemas:skill-eval-review-rubric`. Copy reviewed output into the corresponding schema file, then rerun validation. The other schemas document existing runtime contracts; update their tests and docs alongside future parser changes, without silently tightening runtime acceptance.
