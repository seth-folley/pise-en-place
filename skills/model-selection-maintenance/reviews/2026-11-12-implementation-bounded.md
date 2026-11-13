# Initial Implementation mappings: Bounded

## Review identity and scope

- Review date: 2026-11-12.
- Status: applied — both approved mappings, necessary status/docs/test updates, this record, validation, and final scope inspection are complete.
- Trigger: the human approved the Systemic suggestion and asked to move on to deciding Bounded models, then supplied representative work and a resource priority before approving this conditional proposal.
- Exact cells: Implementation / Bounded / Specialist and Implementation / Bounded / Outcome owner. No other mappings were proposed for change in this publication.
- Prior records: [Investigative](2026-11-12-implementation-investigative.md) and [Systemic](2026-11-12-implementation-systemic.md), both reviewed on 2026-11-12. This record supplements them and does not overwrite earlier uncertainty or approval history.
- Matrix source: `skills/model-selection/SKILL.md`, relative to the package root.
- Baseline whole-file SHA-256: `9f6a21bcef36361546bc666e5ec1f8fced1234ed8a439f9f280926f58f9a18f3`.
- Baseline row: `| Implementation | Pending | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | GPT-6.1 Sol + max | GPT-6.1 Sol + max |`.
- Baseline was re-read after approval; the digest matched and the two Bounded cells were still Pending. No intervening mapping reconciliation was required.
- Git HEAD remains `845743b4123ffe94f606be0bc9bd99c40849c758`; the skills/tests were untracked and README/ROADMAP already had working-copy changes. HEAD is not the baseline identity.
- Candidates: GPT-6.1 Sol/medium, Sol/high, and GPT-6 Luna/high. Terra/high was an earlier suggested local-comparison candidate, but no comparable result established its suitability. This is not an exhaustive current OpenAI ranking.

## Representative assignments and acceptance

The human selected these representative Bounded workloads in the interactive questions:

1. **Specified local features and fixes** — approach is clear and nearby code supplies established patterns.
2. **Mechanical changes with explicit rules** — renames, repetitive updates, or migrations without unresolved design decisions.

The human selected **“Balance outcome quality and total effort”**, weighing model resources together with review, retries, and corrections. No numerical budget, latency target, allowable defect rate, or universal cost/quality exchange rate was supplied. Tests/test automation from a detailed plan was offered as another representative workload but was not selected as the anchor; writing appropriate tests remains part of Implementation.

- Specialist acceptance: implement the requested local behavior/rules, preserve existing APIs and repository conventions, add or exercise appropriate meaningful tests/checks, and hand off a complete contribution without avoidable gaps.
- Outcome-owner acceptance: the same quality bar plus closure of integration and verification gaps within the assigned Bounded outcome.
- Failure consequences include missed edits, incorrect edge behavior, API regressions, weak tests, and added human review/correction. Bounded does not mean easy, low-consequence, or exempt from verification. Large mechanical changes can still be Bounded, while a small change with cross-cutting reasoning may not be.
- This context supports a conditional transfer argument; it does not constitute new comparative performance evidence. The previously identified local-evaluation gap remains.

## Evidence and coverage

Evidence was retrieved on 2026-11-12 during this maintenance session using the documented bounded BenchmarkList HTTP fallback and official source context. Existing retained evidence is reused here; no new model comparison or benchmark was executed after workload clarification. No browser, new MCP connection, paid evaluation, model switch, credential change, or runtime setting update was used.

### B1 — DeepSWE 1.1: Sol effort comparison

Identity, source provenance, embedded chart values, and setup limitations are retained in [E1 of the Investigative record](2026-11-12-implementation-investigative.md#e1--deepswe-11-openais-effortcost-chart).

- Stable benchmark ID `deepswe_1_1`; resource <https://benchmarklist.com/api/v1/benchmarks/deepswe_1_1.json>.
- Snapshot `deepswe_1_1_openai_gpt_6_1_sol_2026_09_29`; source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`; source type `launch_blog_post`; URL <https://openai.com/index/introducing-gpt-6-1-sol/>.
- Sampled/published `2026-09-29T00:00:00.000Z`; retrieval 2026-11-12. OpenAI self-report, feed `openai_gpt_6_1_sol_launch`, source hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`.
- Model `openai-gpt-6.1-sol`; subject type `model_variant`; subject IDs `openai-gpt-6.1-sol__effort-medium` and `openai-gpt-6.1-sol__effort-high`. Exact immutable model versions are unknown.
- Primary `pass_at_1`: task resolution, unit `%`, higher is better. Medium: displayed 73.0%, embedded fraction 0.7301; high: 75.2%, embedded fraction 0.7522.
- Displayed reported cost/task: $0.42 for medium, $0.65 for high; exact embedded chart costs 0.4196/0.6461. Cost is source-row metadata, not a defined primary benchmark metric or a measured cost of the human's acceptable outcomes.
- Exact chart-row harness, tools, task subset/trial counts, budgets, uncertainty, and latency are unknown. Do not borrow the independent DataCurve board's setup; that current board contained no Sol 6.1 rows. The direct OpenAI launch page returned HTTP 403, so the retained chart was not independently revalidated on the live page. OpenAI warns that research/API results may differ from production ChatGPT and older comparison values may reflect later versions.
- Our relevance: Partial for implementation capability; Proxy for selecting effort on these specified local workloads. It supports meaningful coding capability at medium, not a Bounded acceptance guarantee. High's 2.2-point observed advantage is contrary evidence to assuming effort can be reduced without quality loss.

### B2 — FrontierCode 2.0: medium versus high and a cheaper model

Detailed benchmark setup, methodology, and caveats are retained in [E2 of the Investigative record](2026-11-12-implementation-investigative.md#e2--frontiercode-20-cognitions-independent-evaluation) and [S2 of the Systemic record](2026-11-12-implementation-systemic.md#s2--frontiercode-20-thoroughnessmergeability-versus-effort).

- Stable benchmark ID `frontiercode_2`; resource <https://benchmarklist.com/api/v1/benchmarks/frontiercode_2.json>; current structured source <https://cognition.com/data/frontier-code-2.0/data.json>; methodology <https://cognition.com/blog/frontier-code-2.0>.
- Source key `official_benchmark_data:https://cognition.com/data/frontier-code-2.0/data.json`; source type `official_benchmark_data`; snapshot `frontiercode_2_cognition_official_2026_10_30`, sampled `2026-10-30T00:00:00.000Z`.
- Provenance: Cognition, independent leaderboard for these OpenAI rows, not OpenAI self-reports; feed `frontiercode_2_cognition_official`; captured source hash `85b38c86839bf3da10228c928c222823f6a9fe155492df7bb3b651a202f96ab2`. Scoped current structured fields checked on 2026-11-12 matched the retained snapshot; exact run dates are unknown.
- Private version 2.0 suite, 132 tasks, native `codex` harness. Exact model snapshots/harness versions, general trial counts, budgets, confidence intervals, and scoped latency are unknown. Subject type `model_variant`, with IDs formed as `{model_id}__effort-{effort}__agent-harness-codex`.
- Primary `score` from source `new_score`: weighted mergeability rubric aggregate, `%`, higher is better. It is not the percentage of tasks successfully merged or a pass@1 success rate. Blocking failures and unfair solution retrieval zero a run.
- Mean cost is source-reported USD/rollout at list API pricing including public discounts, not subscription billing, cost per successful outcome, or total human correction effort. Token counts are supplied; latency is null for these rows.

| Model ID | Effort | Primary score | Mean USD/rollout | Mean tokens |
| --- | --- | ---: | ---: | ---: |
| `openai-gpt-6.1-sol` | medium | 29.58% | 0.492 | 15686 |
| `openai-gpt-6.1-sol` | high | 34.82% | 0.647 | 22419 |
| `openai-gpt-6-luna` | high | 16.50% | 0.115 | 42170 |

- Our relevance: Partial for implementing correct, tested, maintainable changes; Proxy for the exact Bounded effort/model selection because the benchmark deliberately emphasizes informal specifications and inferred requirements. No reviewed task-level split isolates the human's clear-approach local changes.
- Material contrary evidence: high improves Sol's primary score by 5.24 points at about 32% higher reported cost. This is a meaningful observed gain; the proposal does not dismiss it as unnecessary. Whether that gain shrinks or remains worthwhile on specified local work is unknown. The Luna result does not prove Luna unsuitable for local work, and missing comparable Terra results do not imply poor performance.
- Private tasks/rubrics limit reproducibility. Cognition is also a vendor, although these rows are independent of the OpenAI model developer. There is no measured Pi correction/latency advantage or responsibility-specific comparison.

### B3 — Local-work evidence gaps and feasibility

- Bounded discovery reviewed CodeEditorBench, Aider Polyglot, Aider Refactoring, Android Bench 1.0, and related sources through their bounded catalog resources. The reviewed snapshots contained no current-candidate comparison that established a choice for the selected local workloads. Empty candidate matches are not failed retrievals or evidence of low model quality; full-history/full-catalog coverage is not claimed. Source detail responses reviewed returned `next_offset: null`.
- Official identity/support was checked on 2026-11-12: <https://developers.openai.com/api/docs/models/gpt-6.1-sol>. API ID `gpt-6.1-sol` supports low/medium/high/xhigh/max; tool calling requires Responses. Medium being an official default is not a suitability rationale.
- Pi 1.5.2 read-only catalog lists chat model `openai-codex/gpt-6.1-sol`, reasoning enabled, `medium` mapped to provider `medium`, text/image input. It was listed as available; no execution/quota probe was performed. API model IDs, catalog IDs, and subscription provider IDs are not interchangeable.

## Cell decisions and rationale

| Cell | Before | Proposed | Approved | Actually applied | Basis |
| --- | --- | --- | --- | --- | --- |
| Implementation / Bounded / Specialist | Pending | GPT-6.1 Sol + medium | Yes | GPT-6.1 Sol + medium | Provisional judgment, accepting the local-work transfer uncertainty |
| Implementation / Bounded / Outcome owner | Pending | GPT-6.1 Sol + medium | Yes | GPT-6.1 Sol + medium | Same provisional pair; no measured ownership premium |

**Provisional judgment — both cells:** B1/B2 show substantive implementation capability at medium rather than merely a low price. Given the selected clear-approach local changes and explicit mechanical rules, the proposal expects less need for open-ended discovery than those benchmarks impose. Under the human's balanced-total-effort priority, medium is worth trying as a modest effort reduction while retaining Sol, instead of making the larger capability tradeoff of selecting Luna solely for its price. This expectation is a reasoned transfer judgment, not a measured local result.

- Alternative Sol/high: observed quality is better in both cited setups; its extra cost/tokens may be worthwhile if it avoids enough local mistakes or correction. The exact assumption accepted is that medium's local suitability/resource tradeoff is worth trying despite that uncertainty. We cannot establish that high's gain is negligible on these assignments, or that medium will reduce total effort. Acceptance tests/checks, APIs/conventions, verification, and handoff completeness are not weakened.
- Alternative Luna/high: substantially less reported spending in B2, but lower measured mergeability and more mean tokens. Choosing Sol/medium is a more conservative capability tradeoff, not proof that Luna fails the local acceptance bar or that Sol's premium has measured payback. Both retry/review/correction effort and actual latency remain unknown.
- Outcome owners receive the same pair because the evidence does not isolate responsibility or justify an automatic effort premium. They still own integration and verification gaps.
- Why the earlier Pending decision changed: the human supplied representative workloads and a balanced-total-effort priority, then explicitly accepted this conditional pair and uncertainty. No new performance comparison closed the local-evaluation gap; approval accepts a provisional judgment rather than reclassifying incomplete evidence as a supported optimum.
- The resulting medium/high/max sequence across Implementation happens to be the approved set of cell values. It is not evidence of a universal complexity-to-effort ladder, a fallback/escalation rule, or authority to apply the sequence to other task families.

### Reconsideration and suggested comparison

Reconsider in a human-directed maintenance review if medium repeatedly misses specified edits, introduces regressions, produces weak tests, increases review/correction cycles, or leaves owner verification gaps; if actual total effort favors high or Luna; or if model/provider support changes. Consumers still prescribe the concrete pair and cannot silently substitute/escalate based on provisional status.

Suggested comparison, not authorized execution: Sol/medium, Sol/high, and Luna/high on the same specified local feature/fix plus a mechanical change with explicit rules. Use existing repository patterns, explicit requested behavior, meaningful tests/checks, API/convention preservation, complete requested edits, and no avoidable handoff gaps as acceptance criteria. Measure retries, human review/correction time, elapsed time, and resource usage separately. Terra/high can be added if a comparable setup is established. Do not equate token rates with cost per acceptable outcome.

## Approval and publication

- The human answered the representative-work/priority questions as recorded above. After seeing the concrete two-cell proposal and its uncertainty, they selected **“Approve Sol/medium for both”**. The option explicitly authorized applying the two Bounded cells and recording the provisional rationale, workload, and reconsideration criteria. No stable approval message ID or timestamp is available; none is fabricated.
- Changed files: `skills/model-selection/SKILL.md` (two approved Bounded cells, necessary status sentence, and now-obsolete Pending example/heading), `README.md` (necessary populated-mapping status), `tests/model-selection.test.ts` (approved matrix expectation), and this new record. Existing review records, maintenance policy/references, definitions, closest-fit rules, feasibility boundaries, other Implementation mappings, and non-Implementation rows are unchanged by this publication.
- Resulting whole-source SHA-256: `d79311ce20b9d78d0db5550a40af53b1386a1610f9e92ac573cf2e20e74affb6`.
- Validation: `npm run validate` passed typecheck and all 966 tests across 80 files. SQLite experimental warnings, safety-flag error output, and Supacode `/dev/tty` notification messages appeared during the passing suite. `git diff --check` passed. Direct comparison to the captured working-copy baseline confirmed only the two approved Bounded cells, necessary status/example text, the README status clause, and the approved test expectation changed in edited existing files. The resulting source digest matched the value above. Structural tests do not validate mapping quality.
- No runtime model/settings/authentication change, scheduler, benchmark execution, paid comparison, commit/push, or PR mutation was performed. Pre-existing unrelated working-copy changes remain intact.
- Reload active Pi sessions with `/reload`. Implementation is fully populated for both responsibilities; all 48 cells in the other task families remain Pending.
