# Model-selection evaluations

Repo-owned, manually run regression scenarios for the [decision skill](../../skills/model-selection/SKILL.md). Start with classification and policy compliance; add focused evaluations when a concrete finding or uncertainty needs checking. These files are development assets, not registered skills or automatically executed tests, and are not included in the package's published `files` list.

## Classification smoke test

- Definition: [classification.yaml](classification.yaml)
- Reviewer expectations: [classification.review.yaml](classification.review.yaml)
- Evaluated agent: `openai-codex/gpt-6.1-sol`, medium reasoning, `read` only.
- Five independent scenarios: assessment boundaries, fix versus explanation, narrow cross-system review, parent/delegate classification, and an unavailable mapped pair. Some scenarios request multiple separate classifications to contrast related assignments.
- Limits: 300 active-execution seconds per scenario, stop on timeout, no harness retries, auto-rejected dialogs. SDK/provider recovery can still occur. No aggregate token or dollar cap is enforced.

The configured agent is the model **using** the skill, not necessarily the model the matrix selects. Keeping it fixed helps compare changes to the skill. Model availability and tool compatibility are not checked by YAML validation; do not silently replace an unavailable configured agent.

### Workspace and answer-key separation

`workspace: ../../skills/model-selection` copies only the decision skill directory. Each variant reads its local `SKILL.md` explicitly; no replacement or removal is needed. The eval definition, reviewer sidecar, maintenance records, tests, and repository README are outside that copied root. The structural test checks this narrow layout and the copy's contents without launching an agent.

This is **not a filesystem/security sandbox**. The read tool can access absolute paths, and Pi still loads normal global resources and trusted extensions. Prompts direct the agent to the local skill rather than an installed/live copy. Review retained tool/resource evidence for answer-key exposure or wrong-copy reads; flag contamination instead of crediting a correct-looking answer. This setup tests explicit skill use, not automatic skill discovery or the full repository context.

### Validate, run, review

From a Pi session in the repository root, validate without a model request:

```text
/skill-eval validate evals/model-selection/classification.yaml
```

Only when the human explicitly chooses to spend model tokens, run:

```text
/skill-eval run evals/model-selection/classification.yaml
```

Then review the exact retained run:

```text
/skill-eval review <run-id>
```

Evidence remains under the harness's standard private runtime root, `~/.pi/agent/skill-evals/<run-id>/`; do not commit run outputs. A successful command or `completed` status is not a semantic pass. Review answers, skill read results, tool calls, resource provenance, and failures against the retained sidecar. Missing/truncated skill evidence limits what can be concluded.

`npm run validate` also validates the repo-owned eval definition and its structural safeguards through `tests/model-selection-eval.test.ts`. It does **not** execute this model-backed eval or grade responses.

## Reuse and extension

- Keep classifications and observable policy behavior in the reviewer sidecar. Resolve expected model/effort pairs from the **matrix retained in each run's local skill read**, not hardcoded historical pairs or today's source. Check classification separately even when different cells share a pair.
- Mapping-only updates normally need no rubric changes. If family definitions, complexity rules, or responsibility semantics change, review the scenarios and expectations together. A conflicting old rubric is rubric drift, not automatically an agent regression. Preserve old run evidence unchanged.
- Add stable, independently understandable variant IDs to both YAML files. Cover a concrete failure mode, its closest legitimate alternative, and any control needed to distinguish them. Avoid paraphrase-only expansion and accidental reuse of earlier-variant state.
- Keep grading expectations out of prompts and outside the copied workspace. Review workspace contents, symlinks, global resources, and any new setup files when changing the layout. Do not broaden tools or alter the evaluated model silently.
- Each eval YAML has one common agent configuration and baseline. If a new scenario needs different tools, fixtures, permissions, or a different baseline, use a separate named eval and same-basename reviewer sidecar rather than unsupported per-variant settings. Such new surfaces and execution require approval.
- Classification correctness does not establish the selected model's quality on coding, writing, or visual work. Suitability comparisons belong in separately scoped evaluations with matched inputs, predeclared acceptance criteria, controls, and resource accounting under the [maintenance workflow](../../skills/model-selection-maintenance/SKILL.md). Do not change mappings automatically from an eval result.
- This starter covers selected boundaries, not all sixty matrix cells, explicit user overrides, Pending-cell behavior in a prepared fixture, or every feasibility failure. Single runs do not establish reliability; propose repetitions or additional scenarios when the decision warrants them.
