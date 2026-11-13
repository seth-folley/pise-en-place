# Initial Codebase discovery mappings

## Review identity and scope

- Review date: 2026-11-12.
- Status: applied — all six approved mappings, necessary status/docs/test updates, this record, validation, and final scope inspection are complete.
- Trigger: human request to start Codebase discovery after completing Implementation.
- Scope: all six Codebase discovery cells, across Bounded / Investigative / Systemic and Specialist / Outcome owner. No other family was proposed for change.
- Matrix source: `skills/model-selection/SKILL.md`, relative to the package root.
- Baseline whole-file SHA-256: `d79311ce20b9d78d0db5550a40af53b1386a1610f9e92ac573cf2e20e74affb6`.
- Baseline row: `| Codebase discovery | Pending | Pending | Pending | Pending | Pending | Pending |`.
- Approval-time recheck: source re-read and digest matched; all six affected cells were still Pending. No intervening mapping reconciliation was required.
- Git HEAD: `845743b4123ffe94f606be0bc9bd99c40849c758`. Skills/tests were untracked; README/ROADMAP already had working-copy changes. HEAD alone does not identify the reviewed source.
- Prior relevant discovery review record: none. Same-day Implementation records provide only adjacent evidence: [Bounded](2026-11-12-implementation-bounded.md), [Investigative](2026-11-12-implementation-investigative.md), and [Systemic](2026-11-12-implementation-systemic.md). Their mapping approvals do not automatically transfer to this family.
- Candidates: GPT-6.1 Sol/medium and high, Sol/max as an effort alternative, GPT-6 Luna as a cheaper-model alternative, and GPT-6 Astra/xhigh as the available directly measured repository-comprehension candidate. This was targeted discovery, not an exhaustive current OpenAI comparison.

## Human priority, representative work, and acceptance

The human selected all three representative deliverables:

1. Named-symbol navigation: locate definitions, callers, related tests, and nearby patterns for a supplied symbol/file.
2. Feature-to-code mapping: find relevant implementation/tests from a feature description without known starting symbols.
3. Cross-subsystem dependency mapping: map ownership boundaries, shared dependencies, alternate paths, and relevant test coverage across subsystems.

The human then explicitly instructed: **“Carry forward balanced quality and total effort across all task families unless I specify otherwise. Accurate, appropriately complete results are required; disclose coverage limits. Ask only when a concrete tradeoff needs my decision.”** Retain this as a maintenance preference for subsequent families; it is not authorization to fill their cells, run comparisons, weaken acceptance, or introduce another classification dimension.

- Acceptance: accurate source paths and relationships; verified references; appropriately complete coverage of the agreed scope; relevant definitions, callers, tests, dependencies, and existing patterns; explicit unresolved areas and limitations. Coverage disclosures must not hide avoidable omissions. More output is not automatically a better map.
- A Specialist owns a complete defined contribution/handoff. An Outcome owner must reconcile conflicting paths and close remaining map/coverage gaps within the assigned outcome. Neither label changes the accuracy requirement or grants tools.
- Investigative discovery requires resolving an uncertain starting point or interacting paths. Systemic discovery reconciles subsystem boundaries and cross-cutting dependencies. Code size, unfamiliarity, task duration, and agent title alone do not establish complexity.
- Discovery's primary deliverable remains a map, not a behavioral research answer, diagnosis, design, or implementation. Runtime experiments in a benchmark are not automatically part of a read-only scout's allowed workflow.
- Failure/rework consequences include missed consumers or alternate paths, incorrect dependencies, misleading test coverage, and downstream work based on an incomplete map. No numerical acceptable omission rate, spending budget, latency target, or cost/quality exchange rate was supplied.

## Evidence

Sources were retrieved on 2026-11-12. BenchmarkList site/configured equivalent MCP tools were unavailable, so discovery used its documented bounded HTTP operations. Latest-detail responses for the inspected resources returned `next_offset: null`; full history/catalog coverage is not claimed. No browser, new MCP setup, benchmark execution, paid model comparison, or agent comparison was performed.

### D1 — SWE Atlas Codebase QnA: adjacent repository-comprehension evidence

- Stable benchmark ID: `sweatlas_codebase_qna`; structured resource <https://benchmarklist.com/api/v1/benchmarks/sweatlas_codebase_qna.json>.
- Source board <https://labs.scale.com/leaderboard/sweatlas-qna>, also read for current methodology/context.
- Snapshot `sweatlas_codebase_qna_scale_labs_2026_10_18`; source key `public_leaderboard:https://labs.scale.com/leaderboard/sweatlas-qna`; source type `public_leaderboard`.
- Sampled `2026-10-18T00:00:00.000Z`; retrieved 2026-11-12. Exact evaluation dates are unknown.
- Provenance: Scale Labs; `publisher_kind: independent_leaderboard`, `self_reported: false`, feed `sweatlas_codebase_qna_scale_labs`, source hash `daa4e2519c5bcaa3504c8c2e2fade413d9924ab14072d0534040955c96d45eb6`.
- Evaluated model `openai-gpt-6-astra`, subject `openai-gpt-6-astra__effort-xhigh__harness-codex`, `subject_type: model_variant`, configuration `harness: codex`, `reasoning_effort: xhigh`. Exact model snapshot/harness versions are unknown.
- Primary metric `score`, row label Score, unit `%`, higher is better: 59.14. The methodology defines task resolve rate as satisfying all rubric criteria. Source-reported uncertainty field `confidence_interval_upper` is 4.88 points, displayed as ±4.88; do not infer an undisclosed statistical definition from that field name. Source ranks use an upper-bound confidence-interval rule, not a simple strict capability ordering.
- Setup: 124 technical QnA tasks across 11 public repositories and Go/Python/C/TypeScript. Agents receive a Docker checkout and may build/run software, trace behavior, and run experiments. Rubrics average 12.3 criteria/task and use Claude Opus 4.5 as judge, with all criteria required for task resolution. Source edits fail a programmatic check; temporary scripts must be cleaned up.
- The source categories are architecture/system design (35%), root-cause analysis (30%), onboarding (23%), security (9%), and API/library integration (3%). These mix activities spanning our Research/Diagnosis families, not a pure discovery-map evaluation. The methodology explicitly says simple code exploration is insufficient.
- A July update increased mini-swe-agent steps from 250 to 500 for newer models. The exact budget for the Astra/Codex row, tools beyond general native scaffold context, task-level results, cost, and latency are unknown; do not transfer the mini-swe-agent limit into that row.
- Our relevance: Partial for multi-file comprehension and orientation aspects of Investigative/Systemic discovery; Proxy for a pure map deliverable and read-only scaffold. It establishes relevant Astra/xhigh capability, not Sol discovery performance or a measured marginal benefit over Sol.
- There is no comparable Sol 6.1, Luna, or Terra effort curve in the reviewed current-candidate rows. Missing rows are not zero performance, equivalence evidence, or proof Astra is required.
- A separate StepFun-published comparison claims Astra/max 60.9% (snapshot `sweatlas_codebase_qna_stepfun_step_5_preview_2026_09_20`, sampled `2026-09-20T00:00:00.000Z`, source type `launch_blog_post`, source key `launch_blog_post:https://www.stepfun.com/step-5-preview`, source hash `e8ec82b8e19b6ee7ce5349b4014942bafb71b8ce8d7e8953e7bf792a21fed4d8`). Its harness/task split is undisclosed and it is StepFun's comparison claim, not independent Astra/max replication. Do not interpret 60.9 versus 59.14 as an effort gain.

### D2 — Sol repository implementation evidence: Proxy, not discovery-map accuracy

Detailed source identity, provenance, scores, resource units, and limitations are retained in [B1/B2 of the Bounded Implementation record](2026-11-12-implementation-bounded.md) and [E1/E2 of the Investigative record](2026-11-12-implementation-investigative.md). Reusing them here does not turn implementation results into discovery measurements.

- DeepSWE stable ID `deepswe_1_1`; resource <https://benchmarklist.com/api/v1/benchmarks/deepswe_1_1.json>; snapshot `deepswe_1_1_openai_gpt_6_1_sol_2026_09_29`, sampled `2026-09-29T00:00:00.000Z`, retrieved 2026-11-12.
- Source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`, source type `launch_blog_post`, OpenAI self-report, feed `openai_gpt_6_1_sol_launch`, source hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`. Direct launch-page access returned HTTP 403; the retained chart was not independently revalidated.
- Model ID `openai-gpt-6.1-sol`, subject type `model_variant`, suffix `__effort-medium` or `__effort-high`. Primary `pass_at_1` task resolution, `%`, higher is better: medium 73.0%, high 75.2%. Reported displayed costs/task $0.42/$0.65 (embedded 0.4196/0.6461); exact harness, row task subset/trials, budget, uncertainty, and latency are unknown. These are not map recall scores or observed discovery/subscription costs.
- FrontierCode stable ID `frontiercode_2`; resource <https://benchmarklist.com/api/v1/benchmarks/frontiercode_2.json>; structured source <https://cognition.com/data/frontier-code-2.0/data.json>.
- Snapshot `frontiercode_2_cognition_official_2026_10_30`, sampled `2026-10-30T00:00:00.000Z`, retrieved/scoped fields checked 2026-11-12; source key `official_benchmark_data:https://cognition.com/data/frontier-code-2.0/data.json`, type `official_benchmark_data`, Cognition independent evaluation of OpenAI rows, feed `frontiercode_2_cognition_official`, captured hash `85b38c86839bf3da10228c928c222823f6a9fe155492df7bb3b651a202f96ab2`.
- Private 132-task version 2.0 suite, native Codex harness. Exact model/harness snapshots, general trial counts, budgets, confidence intervals, and scoped latency are unknown. Subject type `model_variant`, IDs `{model_id}__effort-{effort}__agent-harness-codex`.
- Primary `score` from `new_score`, weighted mergeability rubric aggregate in `%`, higher is better, not fraction of tasks merged. Sol/medium 29.58%, high 34.82%, max 38.95%; mean USD/rollout 0.492/0.647/1.029, mean tokens 15686/22419/41479. Luna/high is 16.50%, $0.115/rollout, 42170 mean tokens. Costs use reported list API pricing including public discounts, not observed human total effort or subscription charges.
- Our relevance: Proxy for all proposed discovery pairs. Repository implementation ordinarily exercises exploration and comprehension, and FrontierCode assesses completeness/thoroughness, but neither source measures map correctness, caller/dependency recall, false links, or coverage-limit honesty. D1 supplies activity context, not an independent Sol result.
- Contrary evidence: high's observed quality gains over medium are real within those coding setups. Max improves Sol's FrontierCode score but lowers its reported DeepSWE resolution (71.9% versus high's 75.2%). These different metrics/setups are not averaged or canceled. No evidence establishes either effort ordering for discovery.

### D3 — Other inspected sources and feasibility

- CursorBench 3.1 (`cursorbench_3_1`) includes codebase understanding among mixed coding/review/planning tasks; reviewed snapshots had no current GPT-6 candidate rows. Its mixed aggregate would not isolate map accuracy even if a row existed.
- RepoQA (`repoqa`) and SWE-PolyBench (`swe_polybench`) reviewed snapshots supplied no current-candidate comparison for these mappings. CoREB (`coreb`) evaluates embeddings/rerankers, not the chat-agent work covered by this matrix. Code-QA-Bench and other repository sources were discovered, but this bounded review does not claim exhaustive source coverage or score them by description alone.
- Structured endpoints: `https://benchmarklist.com/api/v1/benchmarks/{benchmark_id}.json` for the stable IDs above; no matching candidate result is distinguished from a retrieval error. No missing result is used as evidence of poor performance.
- Official identity/capability pages were retrieved earlier on 2026-11-12: <https://developers.openai.com/api/docs/models/gpt-6.1-sol>, <https://developers.openai.com/api/docs/models/gpt-6-luna>, and <https://developers.openai.com/api/docs/models/gpt-6-astra>. Sol API ID `gpt-6.1-sol` supports low/medium/high/xhigh/max and requires Responses for tool calling. Capabilities/prices are not performance evidence.
- Pi 1.5.2 read-only catalog was rechecked during this discovery review. Chat model `openai-codex/gpt-6.1-sol`, API `openai-codex-responses`, reasoning enabled, maps `medium` and `high` to the same-named provider efforts and is listed as available. Actual execution/quota was not probed. API IDs, catalog IDs, and subscription provider IDs are distinct.
- Package-owned read-only scout/researcher interfaces do not permit the runtime experiments in D1. That is an evidence-transfer limitation, not authorization to grant tools, modify the environment, or run code. Each consumer still checks its actual provider/interface feasibility.

## Cell decisions

| Exact cell | Before | Proposed | Approved | Actually applied | Decision basis |
| --- | --- | --- | --- | --- | --- |
| Codebase discovery / Bounded / Specialist | Pending | GPT-6.1 Sol + medium | Yes | GPT-6.1 Sol + medium | Provisional judgment |
| Codebase discovery / Bounded / Outcome owner | Pending | GPT-6.1 Sol + medium | Yes | GPT-6.1 Sol + medium | Provisional judgment |
| Codebase discovery / Investigative / Specialist | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |
| Codebase discovery / Investigative / Outcome owner | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |
| Codebase discovery / Systemic / Specialist | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |
| Codebase discovery / Systemic / Outcome owner | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |

### Rationale, alternatives, and marginal value

**Provisional judgment — Bounded, both responsibilities:** for explicit symbol navigation and nearby patterns, try Sol/medium before paying for deeper reasoning. D2 shows substantive repository-task capability rather than only a low price, but map suitability remains an inference. Compared with high, medium uses fewer reported coding resources while giving up observed coding quality; no direct discovery comparison shows how much of that difference survives this more explicit lookup task. Accurate, appropriately complete maps remain required. The human approved that transfer uncertainty rather than declaring medium equivalent to high.

**Provisional judgment — Investigative, both responsibilities:** retain Sol and use high when the starting point or relevant paths must be discovered from a feature description. The expected benefit over medium is fewer prematurely closed searches or missed interacting paths. That is a reasoned transfer from repository comprehension/thoroughness demands, not a measured discovery recall improvement. D1 is only activity context; D2 is Proxy support. The extra resource/correction tradeoff is unmeasured on these maps and was explicitly presented before approval.

**Provisional judgment — Systemic, both responsibilities:** use the same Sol/high pair for cross-subsystem synthesis rather than automatically copying Implementation's max value. The map must reconcile boundaries, alternate paths, dependencies, and tests, but the reviewed evidence does not establish that max improves that deliverable. Keeping high is an accepted trial judgment, not proof that max is unnecessary or high sufficient for every assignment. This is the weakest part of the proposal: neither D1 nor D2 measures the approved Sol/high pair on complete systemic maps.

- Sol/max alternative: FrontierCode favors it and DeepSWE does not; neither determines discovery quality. We do not infer equal capability, an optimum, or absent marginal gain from missing discovery results. The human accepted high as provisional despite this uncertainty.
- Luna alternative: cheaper in D2, but no measured map suitability or correction tradeoff. Choosing Sol is a more conservative capability judgment, not proof that Luna fails the acceptance bar or that Sol's premium has measured payback.
- Astra/xhigh alternative: D1 provides relevant measured comprehension capability, but there is no comparable Sol row, read-only-map comparison, or task-cost/latency evidence establishing a worthwhile premium for these maps. D1's published result alone does not authorize strongest-first routing.
- Responsibility does not receive an automatic premium: no evaluated setup isolates Specialist versus Outcome owner. Owners still must close coverage gaps and reconcile conflicting paths.
- All expected discovery quality/resource differences above are judgments unless explicitly tied to a measured source result. Discovery-specific latency, retries, human review/correction, and cost per acceptable map are unknown. No such cost was calculated from token prices or unrelated success metrics.

### Reconsideration and suggested comparison

Revisit these provisional cells through human-directed maintenance if maps repeatedly miss callers, alternate paths, tests, or dependencies; cite false relationships; overstate completeness; require enough correction to erase resource benefits; or if provider support changes. Coverage disclosures cannot excuse avoidable omissions. Consumers cannot silently substitute/escalate models or efforts because the rationale is provisional.

Suggested comparisons, not authorized execution:

- Bounded: Sol/medium, Sol/high, and Luna/medium on named-symbol definition/caller/test maps.
- Investigative: Sol/medium versus Sol/high on feature-to-code maps without supplied starting symbols.
- Systemic: Sol/high, Sol/max, and Astra/xhigh on a dependency map spanning subsystem boundaries and alternate paths.
- Acceptance across these assignments: independently check source citations and claimed links, relevant in-scope definitions/callers/tests/dependencies, appropriately complete coverage, explicit uncertainty, and no fabricated relationships. Compare false links, consequential omissions, follow-up searches, review/correction time, elapsed time, and resources separately. A read-only comparison must respect that interface's permissions rather than reproducing runtime QnA experiments.

## Approval and publication

- After reviewing the explicit six-cell proposal, alternative model/effort tradeoffs, and missing direct discovery evidence, the human selected **“Approve all six cells”**. The option explicitly named Bounded Sol/medium, Investigative Sol/high, and Systemic Sol/high for both responsibilities and authorized applying/recording the transfer assumptions. No stable approval message ID or timestamp is available; none is fabricated.
- Changed files: `skills/model-selection/SKILL.md` (six approved discovery cells and necessary status sentence), `README.md` (necessary populated-family status), `tests/model-selection.test.ts` (approved discovery row expectation while retaining all row/column shape checks), and this new record. Implementation, definitions, closest-fit rules, feasibility boundaries, maintenance policy/references, and earlier records were not changed.
- Resulting whole-source SHA-256: `e39dc67b9de79810585755f9e1fc708f9949406db9ad912c2b7f027d949c59c9`.
- Validation: `npm run validate` passed typecheck and all 966 tests across 80 files. SQLite experimental warnings, safety-flag error output, and Supacode `/dev/tty` notification messages appeared during the passing suite. `git diff --check` passed. Direct comparison against captured working-copy contents confirmed only the six approved discovery cells, one status sentence, necessary README status text, and the approved discovery-row test expectation changed in edited existing files. The resulting source digest matched the value above. Structural checks do not validate model-selection quality.
- No model/settings/authentication change, scheduler, paid comparison, benchmark execution, commit/push, or PR mutation was performed. Pre-existing unrelated working-copy changes are preserved.
- Reload active Pi sessions with `/reload`. Codebase discovery and Implementation are now populated; all 42 cells in the other seven families remain Pending.
