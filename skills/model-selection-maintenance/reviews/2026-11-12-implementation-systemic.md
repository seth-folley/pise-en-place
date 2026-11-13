# Initial Implementation mappings: Systemic

## Review identity and scope

- Review date: 2026-11-12.
- Status: applied — both approved mappings, necessary status/docs/test updates, this record, validation, and final scope inspection are complete.
- Trigger: continued review of the four remaining Implementation cells, followed by explicit approval of the Systemic suggestion.
- Scope: Implementation / Systemic / Specialist and Implementation / Systemic / Outcome owner. Bounded cells were examined but remain Pending; the previously approved Investigative mappings remain unchanged.
- Prior relevant record: [initial Investigative mappings](2026-11-12-implementation-investigative.md), reviewed on 2026-11-12. Its evidence, source limitations, and explicit provisional status remain applicable; this record does not overwrite it.
- Candidates considered: Sol 6.1/high and max; Astra/high, xhigh, and max. Luna/Terra were also considered during discovery, but no claim of an exhaustive or complete current OpenAI comparison is made.
- Matrix source: `skills/model-selection/SKILL.md`, relative to the package root.
- Baseline SHA-256 of the entire working-copy source: `e57a64015dbf8df75df5f3112fd58f8ff96f32541050fc479fe9b5439fa7387d`.
- Baseline row: `| Implementation | Pending | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | Pending | Pending |`.
- Git HEAD at application: `845743b4123ffe94f606be0bc9bd99c40849c758`. The skills and tests were untracked; README/ROADMAP already had working-copy changes. Git HEAD alone does not identify the reviewed baseline.
- Approval-time baseline recheck: source re-read and digest matched the proposal baseline; both affected cells were still Pending. No intervening mapping reconciliation was required.

### Representative assignments, acceptance, and tradeoff

- Specialist: perform a defined architecture/library migration or refactor whose success requires reconciling module dependencies, preserving behavior and compatibility, and handing off a complete contribution with meaningful tests.
- Outcome owner: complete that assigned migration/refactor, including integration, dependency conflicts, and verification gaps.
- Acceptance considered: requested functionality, compatibility invariants, behavioral parity, appropriate regression tests, scope discipline, and closure of the gaps owned by the assignment. File count, task duration, and a benchmark's difficulty label do not establish Systemic complexity on their own.
- Failure consequences include missed consumers, broken APIs, behavioral regressions, and integration/review rework. These are qualitative consequences, not a fabricated numerical quality threshold or monetary loss estimate.
- The human accepted the proposed Sol/max provisional tradeoff after being shown its substantially longer Android benchmark runtime versus Astra/high. This is acceptance of the stated candidate and tradeoff, not an invented universal preference, budget, or cost/quality exchange rate.
- Pi-specific latency, total retry/correction effort, and high-versus-max task-level gains remain unresolved. No local comparisons were run or authorized.

## Evidence

Read-only discovery used BenchmarkList's documented bounded HTTP operations because no site tool or configured equivalent MCP tool was available. The access instructions and official model catalog/pages were rechecked on 2026-11-12. No browser, new connection, benchmark execution, paid comparison, credential change, or model switch was used. Detail responses for cited resources returned `next_offset: null`; history and the full catalog were not exhaustively reviewed.

### S1 — Android Bench 2.0: migrations, conversions, and system behavior

- Stable benchmark ID: `android_bench_2`.
- Structured resource: <https://benchmarklist.com/api/v1/benchmarks/android_bench_2.json>.
- Snapshot ID: `android_bench_2_official_leaderboard_2026_10_26`.
- Source key: `official_public_leaderboard:https://developer.android.com/bench`; source/row type `official_public_leaderboard`.
- Source board: <https://developer.android.com/bench>; methodology: <https://developer.android.com/bench/methodology>. Both were accessible for current context on 2026-11-12.
- Sampled: `2026-10-29T00:00:00.000Z`; artifact captured at date precision `2026-10-29`; retrieval: 2026-11-12. Source version says latest results as of October 26th. Exact evaluation dates are unknown.
- Provenance: Google (Android Developers), `publisher_kind: independent_leaderboard`, feed `android_bench_2_official_leaderboard`, `self_reported: false` for OpenAI rows. Google also evaluates its own models; the OpenAI rows are not OpenAI self-reports.
- Supplied source hash: `45818d482265855185247d7e416133664013d6e7efbc513acd904ecfd8efc220`; captured artifact byte count 690231, content type text/html. Source row count 11, edition October 26th, legacy 1.0 excluded.
- Setup: private 30-task version 2.0 suite, five independent runs/task. Harbor containerized Android emulators; compared systems use the `codex` harness. Exact harness/model snapshot versions, row-specific tool inventories, budgets, and interval confidence level are unknown. Model-label match confidence is `medium` in the catalog, not an immutable snapshot identity guarantee.
- Subject type `agent_model_system`. Sol ID: `openai-gpt-6.1-sol`; subject `android_bench_2_openai-gpt-6.1-sol__effort-max__agent-harness-codex`. Astra ID: `openai-gpt-6-astra`; subject `android_bench_2_openai-gpt-6-astra__effort-high__agent-harness-codex`.

| System | Primary pass rate | Reported interval | Completion rate | Mean full-suite latency | Mean full-suite cost |
| --- | ---: | --- | ---: | ---: | ---: |
| Sol 6.1 / Codex / max | 29.3% | 15.3–42.7% | 82.8% | 26.6 hours | $99.5 |
| Astra / Codex / high | 28.0% | 13.3–42.0% | 82.2% | 7.9 hours | $375.7 |

- Primary metric `pass_rate_pct`, unit `%`, higher is better: a run fully solves the task, achieving perfect score with functional/visual/constraint requirements satisfied. A continuous completion score is secondary and must not be relabeled as success probability.
- Resource metrics: `avg_latency_hours`, hours per 30-task run, lower is better; `avg_cost_usd`, USD per full benchmark run, lower is better. The live page describes these as average time to solve 30 tasks across runs and average cost per full benchmark run. They are not per-task costs/latencies or subscription charges. `completion_rate_pct` is a continuous completion score scaled to percent, higher is better.
- The methodology includes 13 library/architecture migrations (for example RxJava to Coroutines and Retrofit to Ktor), two cross-platform app conversions, nine app-creation tasks, and six platform-feature tasks. These involve interacting implementation constraints, not merely many files. Verification combines runtime instrumentation, database/system-boundary checks, regression suites, requirements, and multimodal UI checks. The visual judge is Gemini 3.5 Flash; its calibration claims are source claims, not independently established here.
- Our relevance: Direct for the architectural migration/conversion activities represented by Systemic Implementation; Partial for each whole cell, complete outcome ownership, and transfer beyond Android/Codex into Pi. The aggregate does not isolate migration-task scores or responsibility.
- Material contrary evidence: Sol/max is substantially slower in this evaluation. Wide intervals and similar aggregates do not establish equivalent capability. Both full-task pass rates leave substantial room for failure. Mean completion does not satisfy an assignment's acceptance bar.
- Coverage/freshness: the current live board contains additions absent from the retrieved 11-row catalog snapshot, including a newer Terra row. No score scrape was used to fill that structured-data gap. Therefore this is a bounded comparison, not proof that Sol beats every current alternative. No new sampled date is fabricated from live page access.

### S2 — FrontierCode 2.0: thoroughness/mergeability versus effort

Detailed identity, provenance, metrics, setup, and limitations are retained in [E2 of the prior record](2026-11-12-implementation-investigative.md#e2--frontiercode-20-cognitions-independent-evaluation).

- Stable benchmark ID `frontiercode_2`; resource <https://benchmarklist.com/api/v1/benchmarks/frontiercode_2.json>.
- Source key `official_benchmark_data:https://cognition.com/data/frontier-code-2.0/data.json`; source type `official_benchmark_data`; current structured data <https://cognition.com/data/frontier-code-2.0/data.json>; methodology <https://cognition.com/blog/frontier-code-2.0>.
- Retained snapshot `frontiercode_2_cognition_official_2026_10_30`, sampled `2026-10-30T00:00:00.000Z`; source hash `85b38c86839bf3da10228c928c222823f6a9fe155492df7bb3b651a202f96ab2`; Cognition independent evaluation of the OpenAI rows, not OpenAI self-reports. Scoped structured rows were rechecked on 2026-11-12 and matched the earlier review.
- Private 132-task suite, version 2.0, `codex` harness. Exact immutable models/harness versions, full-suite trial counts, budgets, uncertainty, and scoped latency are unknown. Subject type `model_variant`; IDs `openai-gpt-6.1-sol` and `openai-gpt-6-astra`, subject suffix `__effort-{effort}__agent-harness-codex`.
- Primary `score` from source `new_score`: weighted rubric aggregate in `%`, higher is better; not percentage of tasks merged or pass@1. Blocking failures and unfair solution retrieval zero runs. Cost is reported mean USD/rollout at list API pricing including public discounts, not total correction cost.

| Pair | Primary score | Mean USD/rollout | Mean tokens |
| --- | ---: | ---: | ---: |
| Sol 6.1 / high | 34.82% | 0.647 | 22419 |
| Sol 6.1 / xhigh | 32.33% | 0.695 | 24789 |
| Sol 6.1 / max | 38.95% | 1.029 | 41479 |
| Astra / high | 38.31% | 4.277 | 18433 |
| Astra / max | 42.77% | 6.676 | 36354 |

- Our relevance: Partial for Systemic Implementation. Thoroughness, compatibility, regression avoidance, tests, and integration requirements bear on incomplete cross-module changes. Larger average task size alone does not prove our Systemic classification, and the aggregate does not isolate systemic tasks or complete ownership.
- Sol/max gains 4.13 score points over high at about 59% more reported cost and 85% more mean tokens. This is an observed setup-specific tradeoff, not proof that max reduces total human rework or always improves outcomes. Astra/max gains 3.82 score points over Sol/max at about 6.5 times reported mean cost; the human has not supplied an exchange rate making this automatically worthwhile.
- Cognition documents non-monotonic effort and scope violations, including an Astra queue-race fix that preserves a public API at low effort while higher-effort rewrites can break it. Pooled blocker-category curves are not Sol-specific evidence of which failures max avoids.

### S3 — SWE Atlas Refactoring: relevant Astra capability, missing Sol comparison

- Stable benchmark ID `sweatlas_refactoring`; resource <https://benchmarklist.com/api/v1/benchmarks/sweatlas_refactoring.json>.
- Snapshot `sweatlas_refactoring_scale_labs_2026_10_18`; source key `public_leaderboard:https://labs.scale.com/leaderboard/sweatlas-refactoring`; source type `public_leaderboard`; source <https://labs.scale.com/leaderboard/sweatlas-refactoring>.
- Sampled `2026-10-18T00:00:00.000Z`, retrieved 2026-11-12; current source context was accessible. Publisher Scale Labs, independent leaderboard, not self-reported; feed `sweatlas_refactoring_scale_labs`; source hash `ec52e16ff7cded727e05b91c02fe89f2a593308de16eb823b3278df6acd50c8f`.
- Evaluated `openai-gpt-6-astra`, subject `openai-gpt-6-astra__effort-xhigh__harness-codex`, `subject_type: model_variant`, Codex/xhigh. Primary `score`: task resolve rate, row unit `%`, higher is better, value 59.05, with reported uncertainty 6.43 points in field `confidence_interval_upper`. That source uncertainty field is preserved, not inferred into a new statistical definition.
- Methodology describes 70 refactoring tasks. Resolution requires behavior-preserving tests and all must-have rubrics, including structural completeness, updating consumers, cleanup, and avoiding regressions. The agent changes source only; test modifications fail. Harbor/Modal sandbox and standard shell/build/test tools are described; exact Astra harness/model version, run count, budget, and resource cost/latency are unknown. Refactoring rubric judge is Claude Opus 4.5 per source methodology.
- Our relevance: Partial for cross-module refactoring aspects of Systemic Implementation. No comparable Sol row was found in the reviewed snapshots, so this supports Astra capability but does not establish its marginal value over Sol/max or justify a model change by itself.

### Contrary and feasibility evidence retained from the prior record

- [DeepSWE E1](2026-11-12-implementation-investigative.md#e1--deepswe-11-openais-effortcost-chart): OpenAI self-reports Sol/high at 75.2% resolution and max at 71.9%, with displayed costs $0.65/$1.57 per task. This is material contrary evidence to automatic max escalation; exact source-row harness and uncertainty are unknown. The direct OpenAI launch page returned HTTP 403, and its retained chart was not independently revalidated. Different tasks/metrics/setups are not averaged with S2.
- [SWE-Marathon E4](2026-11-12-implementation-investigative.md#e4--swe-marathon-v11-dated-contrary-evidence-to-automatic-astra-escalation) is dated, freshness-qualified evidence against assuming Astra always improves aggregate outcomes. It does not prove equivalence or select an effort for this cell.
- Official model pages <https://developers.openai.com/api/docs/models/gpt-6.1-sol> and <https://developers.openai.com/api/docs/models/gpt-6-astra> were rechecked on 2026-11-12. Sol API ID `gpt-6.1-sol` supports low/medium/high/xhigh/max and requires Responses for tool calling. These capability facts are not performance evidence.
- Pi 1.5.2 read-only catalog discovery lists chat model `openai-codex/gpt-6.1-sol`, reasoning enabled, and `max` mapped to provider `max`. It was listed as available, but no execution/quota probe was made. OpenAI API IDs, BenchmarkList IDs, and Pi subscription provider IDs remain distinct. Read-only subagent roles are not granted implementation tools by this mapping.

## Cell decisions and rationale

| Cell | Before | Proposed | Approved | Actually applied | Basis |
| --- | --- | --- | --- | --- | --- |
| Implementation / Systemic / Specialist | Pending | GPT-6.1 Sol + max | Yes | GPT-6.1 Sol + max | Provisional judgment; S1/S2 and explicit acceptance of the resource/latency tradeoff |
| Implementation / Systemic / Outcome owner | Pending | GPT-6.1 Sol + max | Yes | GPT-6.1 Sol + max | Same provisional pair; responsibility-specific ownership is only partially measured |
| Implementation / Bounded / Specialist | Pending | Retain Pending | No mapping approved | Pending | Comparative suitability for specified local changes remains unresolved |
| Implementation / Bounded / Outcome owner | Pending | Retain Pending | No mapping approved | Pending | Same gap; responsibility alone does not justify changing effort |

**Provisional judgment — both Systemic cells:** the conditional rationale is that migration/conversion evidence establishes meaningful relevant capability (S1), while S2 offers a mergeability/thoroughness gain over Sol/high worth trying for dependency-reconciling work. This is not just choosing a tier by complexity. The human accepted the suggestion after seeing the higher observed runtime versus Astra/high. S1 does not compare Sol/high, and S2 does not isolate Systemic tasks; the transfer into general Systemic/Pi work and the total correction benefit remain judgments. A 29.3% benchmark full-task pass rate is not a guarantee of meeting actual assignment acceptance.

Alternatives and marginal benefit:

- Sol/high is a credible lower-resource alternative and remains the Investigative mapping. Max's S2 gain must matter through more complete, compatible changes to justify its extra cost/tokens; such per-task correction savings have not been measured. DeepSWE's opposite effort ordering stays visible.
- Astra/high is a credible elapsed-time alternative: S1 reports 7.9 hours rather than 26.6 hours per full-suite run at $375.7 rather than $99.5. Similar aggregates/wide intervals do not establish equal outcomes. Choosing Sol does not mean Astra is unsuitable or slower; the accepted proposal tolerates the observed latency tradeoff rather than inventing a universal preference.
- Astra/max has a higher S2 primary score, but no evidence establishes that its substantial reported cost premium is warranted for this cell across representative tasks. S3 supports Astra/xhigh for refactoring without a comparable Sol row. These are not independently optimized fallback choices for matrix consumers.
- Neither pair is claimed optimal or guaranteed. Costs are source-reported evaluation resources, not subscription charges or observed costs for the human's work. No cost-per-success calculation was made.

Reconsider in a human-directed maintenance review if Sol/max repeatedly misses consumers, violates compatibility/scope, leaves verification gaps, or is too slow for actual assignments; if representative high/max/Astra comparisons show a worthwhile difference in accepted outcomes and total effort; or if provider support changes. Such observations do not authorize consumers to substitute/escalate automatically. Suggested comparisons, not authorized runs: Sol/high, Sol/max, and Astra/high on the same architecture/library migration and cross-module refactor, judged by explicit compatibility invariants, parity/regression tests, complete call-site updates, and integration-gap closure, plus elapsed/review/correction time.

**Insufficient evidence — Bounded cells:** no current-candidate result in the reviewed local-edit/refactoring/Aider/Android-1.0 snapshots isolated the intended specified local changes. Missing results do not mean poor capability, and imperfect coverage alone is not the reason for Pending: the unresolved choice is whether lower effort/model cost still meets the acceptance bar without extra correction effort. Suggested candidate pairs are Luna/high, Terra/high, Sol/medium, and Sol/high on specified components, local fixes, or test-writing tasks following established patterns. Acceptance requires requested behavior, meaningful tests, preserved APIs/conventions, and no avoidable handoff gaps. The human asked to continue deciding these cells; that is investigation/proposal authority, not approval of any Bounded pair or paid comparison.

## Approval and publication

- Initially the human selected “Keep all four remaining cells Pending”; no no-change record was saved for that choice. Later the human explicitly said, **“Lets go for your systemic suggestion and move on to deciding models for Bounded”**. In context, the Systemic suggestion was Sol 6.1/max for both Specialist and Outcome owner, with Bounded remaining Pending. This later approval authorizes only those two mappings and the normal qualified publication record. No stable message ID or approval timestamp is available; none is fabricated.
- Applied files: `skills/model-selection/SKILL.md` (two Systemic cells and necessary status text), `README.md` (necessary populated-mapping status), `tests/model-selection.test.ts` (approved matrix expectation), and this new record. The earlier record, maintenance rules/references, definitions, closest-fit rules, feasibility boundaries, Investigative cells, Bounded cells, and non-Implementation rows were not changed by this publication.
- Resulting whole-source SHA-256: `9f6a21bcef36361546bc666e5ec1f8fced1234ed8a439f9f280926f58f9a18f3`.
- Validation: `npm run validate` passed typecheck and all 966 tests across 80 files. SQLite experimental warnings, safety-flag error output, and Supacode `/dev/tty` notification messages appeared during the passing suite. `git diff --check` passed. Direct comparison against the captured working-copy baseline confirmed only the two approved Systemic cells, one status sentence, one README status clause, and the approved test expectation changed in the edited existing files. The resulting source digest matched the value above. Structural checks do not establish the quality of the mappings.
- No runtime settings, model switch, credentials, scheduled job, commit/push, paid model comparison, or PR mutation was performed. Pre-existing unrelated working-copy changes are preserved.
- Reload active Pi sessions with `/reload` to pick up the updated skill. Bounded Implementation and all non-Implementation cells remain Pending.
