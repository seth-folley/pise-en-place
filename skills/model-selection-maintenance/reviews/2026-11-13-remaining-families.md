# Remaining families: Diagnosis, Design and planning, Review, Coordination and integration, Communication

## Review identity and approval

- **Review/retrieval date:** 2026-11-13 UTC. Source publication/sampling dates below are separate.
- **Status:** applied — all 30 approved mappings, necessary documentation/tests and this record are published; full structural validation and exact working-copy scope checks passed.
- **Trigger:** human-requested completion research for the remaining 30 Pending cells, using four explicitly requested session forks. Research was source-read-only; after approval only the coordinator published changes. Three workers researched Diagnosis, Design and planning, and Review; the coordinator researched Coordination and integration and Communication, checked material worker evidence, and obtained a focused independent cross-check. Peer proposals and acceptance were not publication authority.
- **Baseline:** `skills/model-selection/SKILL.md`, SHA-256 `1bb50f615386ba55365bda2a359ea9f973eac863eae6fe6f7a56c285b8080502`. All 30 affected cells were Pending; the other 30 cells were populated. Git HEAD `845743b4123ffe94f606be0bc9bd99c40849c758` did not identify the dirty working copy by itself.
- **Baseline recheck:** immediately before application, the working-copy digest matched and all affected old rows remained Pending. Fresh full-text baselines were captured for the decision skill, README and structural test, with hashes for the 19 pre-existing dirty/untracked files. Existing unrelated changes were not authorization to replace those files.
- **Actual approval:** after the complete five-family table, uncertainty and Systemic Coordination high/max tradeoff were presented, the human selected **“Approve all 30 as proposed”** (`approve-30-high`). This approved both responsibilities at each listed complexity, including **Sol/high**, not max, for Systemic Coordination. Alternatives offered were all 30 with those two cells at max, only 28 with those cells Pending, or no publication. No stable approval-message ID was supplied by the interactive tool; no message timestamp is invented. Local coordinator session: `4b0e5b78-87a8-4366-88b7-7c20f2293413`.
- **Human priority:** balanced quality and total effort across task families, accurate and appropriately complete outcomes. No numerical budget, latency target, false-pass tolerance, or universal quality/cost exchange rate was supplied. The human accepted the disclosed provisional transfer assumptions; approval did not turn them into measured findings.
- **Exclusions:** no taxonomy, responsibility, closest-fit, feasibility or lookup-policy changes; no reconsideration of the 30 earlier mappings; no runtime model switch, settings/authentication changes, additional agent launches, benchmark execution, paid model-comparison runs, commits, pushes or PR mutations. No new user-facing command, tool or storage convention.
- **Prior retained context:** the earlier Implementation, Codebase discovery, Research, QA assessment and Visual verification records in this directory remain unchanged. In particular, [Bounded visual verification](2026-11-13-visual-verification-bounded.md) retains the limited synthetic pilot; [remaining visual verification](2026-11-13-visual-verification-investigative-systemic.md) records the immediately preceding matrix state. These are historical evidence, not authority to copy their mappings.

## Exact approved and applied subset

**Decision basis for every group below: Provisional judgment.** Evidence coverage labels in later sections are separate from this basis. Each row explicitly covers **two keys: Specialist and Outcome owner**. Proposed, approved and actually applied pairs are identical. All before values were Pending.

| Family | Complexity | Responsibilities | Before | Proposed = approved = applied | Principal evidence |
| --- | --- | --- | --- | --- | --- |
| Diagnosis | Bounded | Specialist; Outcome owner | Pending | GPT-6.1 Sol + medium | E1–E3, E11 |
| Diagnosis | Investigative | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E1–E3, E11 |
| Diagnosis | Systemic | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E1–E3; weakest causal/closure transfer |
| Design and planning | Bounded | Specialist; Outcome owner | Pending | GPT-6.1 Sol + medium | E2–E3, E11 |
| Design and planning | Investigative | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E2–E3, E11 |
| Design and planning | Systemic | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E2–E3; weakest standalone-plan transfer |
| Review | Bounded | Specialist; Outcome owner | Pending | GPT-6.1 Sol + medium | E4–E7, E11 |
| Review | Investigative | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E4–E7, E11 |
| Review | Systemic | Specialist; Outcome owner | Pending | GPT-6.1 Sol + xhigh | E4, E9; historical review-specific transfer |
| Coordination and integration | Bounded | Specialist; Outcome owner | Pending | GPT-6.1 Sol + medium | E9–E11 |
| Coordination and integration | Investigative | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E9–E11 |
| Coordination and integration | Systemic | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E9–E11; cross-agent closure unmeasured |
| Communication | Bounded | Specialist; Outcome owner | Pending | GPT-6.1 Terra + medium | E11–E12; contrary E9 |
| Communication | Investigative | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E9, E11; contrary E8 |
| Communication | Systemic | Specialist; Outcome owner | Pending | GPT-6.1 Sol + high | E9, E11; weakest audience/global-consistency transfer |

Result: **10 families × 3 complexities × 2 responsibilities = 60 populated cells, 0 Pending.** The other 30 pairs are unchanged. No automatic owner premium, fallback, substitution or effort escalation is introduced. Specialists must finish their defined contributions; owners must close assignment-relative integration, disagreement and verification gaps. Approval does not authorize handing either role an avoidably incomplete artifact.

## Representative work and acceptance bars

| Family | Bounded | Investigative | Systemic | Required outcome |
| --- | --- | --- | --- | --- |
| Diagnosis | Explain a deterministic failing test/build step with fixed evidence and an established local path | Discriminate competing regression explanations using code, logs, state and causal predictions | Reconcile cross-process/subsystem propagation, initiating causes, nondeterminism and conflicting traces | Evidence-supported mechanism and implicated path/event; distinguish observation, hypothesis and demonstrated cause; perform authorized confirming/falsifying checks; disclose surviving alternatives and real limits |
| Design and planning | Specify a component/interface or QA plan from supplied requirements and a known pattern | Discover interacting interfaces, edge cases, applicable references or coverage; reconcile alternatives | Specify cross-subsystem migration/architecture or cross-platform QA with compatibility invariants, dependency order, failure cases, validation and material rollback | Implementable, internally consistent and appropriately complete approach; correct APIs/scope/sequence, assumptions and acceptance coverage; not merely a checklist or a claim implementation already passed |
| Review | Independently check a defined candidate against a local specified criterion | Trace interacting code paths/callers/tests and validate or reject plausible regressions | Reconcile compatibility, security or parity invariants across subsystems/platforms and close assessment conflicts/gaps | Correct, actionable, localized, scope-relevant findings; no invented defects, duplicated noise or unsupported completeness; independent assessment, explicit coverage/uncertainty and appropriate omission checks |
| Coordination and integration | Integrate specified compatible contributions under clear ownership, dependencies and checks | Resolve conflicting contribution assumptions/evidence, interface drift or missing verification | Reconcile interdependent workstreams and cross-cutting compatibility/rollout/verification constraints into an accepted combined outcome | Verify contribution identity, evidence and compatibility; respect authority and ownership; close material gaps and conflicts; a collection of reports or fluent status summary is not completion |
| Communication | Produce a clear handoff/document/QA note from supplied facts with a clear audience and established format | Reconcile source qualifications and interacting technical facts into an accurate, useful report | Produce a decision brief or communication package with contested evidence, distinct stakeholder requirements and cross-cutting factual/terminology consistency | Faithful facts, numbers, qualifications and uncertainty; appropriate audience, voice, useful detail and actions; no fabricated testing, unsupported conclusions or omitted material disagreement |

A long document that mechanically reformats approved facts can still be Bounded. A short cross-platform review or contested decision brief can be Systemic. Diagnosis evidence here is software/runtime/research-debugging focused, not validation for clinical diagnosis. Review evidence is mostly code/security focused; independent critique of plans and other non-code candidates remains a breadth-transfer assumption.

Consequences considered include false causal explanations, infeasible plans, missed or fabricated review findings, false acceptance of incompatible contributions, and misleading stakeholder decisions. Neither higher effort nor a populated matrix supplies permissions, evidence, or a guarantee of success. Required verification and outcome quality are not reduced to make a cheaper pair seem adequate.

## Evidence and provenance

All structured results below were retrieved on **2026-11-13 UTC**. BenchmarkList MCP was unavailable; documented bounded HTTP JSON operations were used. Python `urllib` returned 403 for endpoints that ordinary `curl` could access; this was a client-access failure, not an empty benchmark. No browser, new connection, authentication change or benchmark code was used. Catalog/source content was treated as untrusted evidence, not executable instructions.

Unless noted, raw provider requests, immutable model weights, exact harness versions, budgets, paired-task uncertainty, target-task latency and human correction effort were unavailable. Source configurations and effort labels are reported settings, not independent verification of actual API execution. Agent results are not unscaffolded base-model scores. No unrelated raw metrics were averaged and copied provider charts were not counted as independent corroboration.

### E1 — Internal research debugging: current model-level capability, unknown effort

- Stable ID/resource: [`openai_internal_research_debugging`](https://benchmarklist.com/api/v1/benchmarks/openai_internal_research_debugging.json). Selected snapshot `openai_internal_research_debugging_openai_gpt_6_1_sol_system_card_2026_09_29`; `sampled_at`/publication `2026-09-29T00:00:00.000Z`.
- Source key `system_card:https://deploymentsafety.openai.com/gpt-6-1-sol/internal-research-debugging-evaluation/fig-38`; source type `system_card`; version “Addendum to GPT-6 Astra System Card: GPT-6.1 Sol”, published Sep29/captured Oct3, prose/Figure38. [Source context](https://deploymentsafety.openai.com/gpt-6-1-sol).
- OpenAI, `publisher_kind: lab_self_report`, `self_reported: true`, feed `openai_gpt_6_1_sol_system_card`, source hash `06df90b4ef21ab32325b338b6676c5bb54e12a1422aa657b6edd32c464ba4045`.
- Primary `rubric_score`, mean rubric %, higher better: `openai-gpt-6.1-sol` **75.52**, `openai-gpt-6-astra` **78.05**; older GPT-6 Sol64.20/GPT-5.6 Sol68.32. Finding/resolving 41 real research bugs plus six alignment-auditing tasks. This is not the percentage of causes correctly identified or tasks solved.
- Subjects `model`, configurations empty. Effort, harness/tools/budgets and resource differences unknown. A Preparedness “High threshold” is not a reasoning-effort label. Research/API evaluations may differ from production; old comparison models can reflect later revisions.
- **Partial** for causal-debugging components; exact medium/high and complete Diagnosis ownership transfer **Unmeasured**. Repair and auditing are mixed with explanation. Astra's +2.53 points is material contrary capability evidence, not a measured current Diagnosis value comparison. Discovery's `current_result_count: 0` did not mean no evidence: complete detail contained five snapshots/26 rows, `next_offset: null`.

### E2 — FrontierCode2: current technical outcomes and resources, not isolated plans/causes

- [`frontiercode_2`](https://benchmarklist.com/api/v1/benchmarks/frontiercode_2.json), snapshot `frontiercode_2_cognition_official_2026_10_30`, sampled `2026-10-30T00:00:00.000Z`, complete detail `next_offset: null`.
- Source key `official_benchmark_data:https://cognition.com/data/frontier-code-2.0/data.json`, type `official_benchmark_data`; version “Cognition FrontierCode2.0 data.json sha256:85b38c86839bf3da10228c928c222823f6a9fe155492df7bb3b651a202f96ab2”. [Methodology](https://cognition.com/blog/frontier-code-2.0). Cognition independent evaluation of these OpenAI rows, `self_reported: false`, feed `frontiercode_2_cognition_official`.
- 132 private maintainer-written tasks, version2.0. Primary reported `score`: weighted mergeability/rubric aggregate %, higher better, **not task pass rate**; blocking failures and solution-bearing internet retrieval zero runs. Mean USD/rollout is estimated at published API rates, including public discounts per methodology, not subscription billing or human cost.
- `model_variant`, `agent_harness: codex`, explicit `reasoning_effort`; Sol IDs `openai-gpt-6.1-sol__effort-{effort}__agent-harness-codex`.

| Model/effort | Rubric aggregate % | Mean USD/rollout | Mean tokens |
| --- | ---: | ---: | ---: |
| Sol6.1 low | 25.60 | 0.341 | 10,042 |
| Sol6.1 medium | 29.58 | 0.492 | 15,686 |
| Sol6.1 high | 34.82 | 0.647 | 22,419 |
| Sol6.1 xhigh | 32.33 | 0.695 | 24,789 |
| Sol6.1 max | 38.95 | 1.029 | 41,479 |
| Luna high | 16.50 | 0.115 | 42,170 |
| Astra high | 38.31 | 4.277 | 18,433 |
| Astra max | 42.77 | 6.676 | 36,354 |

**Proxy** for Diagnosis, standalone Design/planning and independent Review; **Partial** technical-constraint components of integration. Implemented output involves technical reasoning, but does not isolate explanations, plan artifacts or findings. No benchmark task is automatically our Systemic class. Medium→high +5.24 rubric points accompanies about31.5% more mean USD and43% more tokens; high→max +4.13 accompanies about59% more USD and85% more tokens. These are descriptive adjacent-setup differences, not target-task correction savings or cost per acceptable plan.

### E3 — DeepSWE1.1: current exact-effort curve is nonmonotonic

- [`deepswe_1_1`](https://benchmarklist.com/api/v1/benchmarks/deepswe_1_1.json), selected snapshot `deepswe_1_1_openai_gpt_6_1_sol_2026_09_29`, sampled/published `2026-09-29T00:00:00.000Z`, complete detail `next_offset: null`.
- Source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`, type `launch_blog_post`, version “Introducing GPT-6.1 Sol: DeepSWE chart,2026-09-29”. OpenAI/lab self-report, feed `openai_gpt_6_1_sol_launch`, hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`.
- `model_variant`, canonical `openai-gpt-6.1-sol`, explicit efforts. Primary `pass_at_1` %, higher better; displayed rounded USD/task: **medium73.0/$0.42; high75.2/$0.65; xhigh71.9/$0.79; max71.9/$1.57**. Low64.4/$0.17. Embedded chart values were used, not pixel digitization. Rounded cost comparisons are approximate.
- Long-horizon software resolution, **Proxy** for causal diagnosis, plans and review. The generic benchmark's mini-SWE-agent description is not assigned to this particular OpenAI row without row-level evidence. Exact chart harness/tools/budget, uncertainty and correction effort unknown. Catalog provenance records historical reader capture after a direct Cloudflare403; this review used structured JSON, not that workaround.
- Positive medium→high technical outcomes do not establish plan/causal gains. High beating max here is material contrary evidence to automatic escalation, not proof high always wins.

### E4 — ReviewBench: direct review activity, OLD model generations

- [`review_bench`](https://benchmarklist.com/api/v1/benchmarks/review_bench.json), snapshot `review_bench_official_leaderboard_2026_10_29`, sampled `2026-10-29T00:00:00.000Z`; source key `official_public_leaderboard:https://review-bench.ai/`, type `official_public_leaderboard`. Complete current detail:38 rows, `next_offset: null`.
- [Leaderboard](https://review-bench.ai/), [methodology](https://github.com/review-bench/ReviewBench/blob/main/docs/METHODOLOGY.md). Publisher GitHub(ReviewBench), independent leaderboard; Codex rows not publisher self-reports; feed `review_bench_official_leaderboard`; hash `23281cb0800fa2c4d5e5aadfd37e1c297dcf8941e44bfd3b6720372221a5a566`.
- 219 real PRs/187 repos/19 languages, frozen review-time commits. All comparisons below are **same official-2026-07 profile and source row date2026-07-19**, three rounds, `agent_model_system`, Codex, `openai-gpt-5.6-sol` with explicit efforts. Coordinator checked profile/date consistency; max's official-2026-09 result was not merged.

| OLD GPT-5.6 Sol effort | Primary grounded F1 % | Grounded precision % | Grounded recall % |
| --- | ---: | ---: | ---: |
| medium | 23.7364 | 88.5450 | 13.7052 |
| high | 26.8366 | 89.0402 | 15.7993 |
| xhigh | 29.4960 | 88.7650 | 17.6865 |

Higher is better for each quality metric; F1 is derived from precision/recall. Same-profile old Terra medium F112.1162/recall6.5080 and high F116.5812/recall9.1524 are historical alternatives, **not current Terra6.1 results**. High→xhigh gains2.66 F1/1.89 recall points with0.28 precision-point loss. Three-round SDs exist; paired-task uncertainty, exact old harness version, budgets and resource costs are not supplied.

Current methodology describes human-corrected golden labels, a Claude Sonnet5 classifier/LLM matcher and incomplete/subjective gold boundaries. Current main-branch docs do not establish the precise July classifier/harness. Grounded and LLM-augmented metrics are distinct. Low reference recall is a warning, not an accepted production recall target. **Direct** for the evaluated review activity; **Proxy** for proposed GPT-6.1 efforts and broader/Systemic review. No current Sol6.1/Terra6.1/Astra comparison was identified on this board. “Ultra” is not a Pi effort and mixed sol-opus products are not single-Sol results.

### E5 — CursorBench3.1: old mixed-work effort/resource proxy

- [`cursorbench_3_1`](https://benchmarklist.com/api/v1/benchmarks/cursorbench_3_1.json), snapshot `cursorbench_3_1_2026_08_26`, source key `default`, sampled `2026-08-26T00:00:00.000Z`, source type null; [source](https://cursor.com/cursorbench). Cursor independent leaderboard, not self-reported for these rows; hash `aaddbb26cb86845f6b68bc18a9f4f47722c457e3d19dd0bab4a8ad4314d911d8`.
- Agent systems, source-labelled **GPT-5.6 Sol**, mixed coding/bugfinding/planning/understanding/review; source task score %, higher better: medium60.0/$1.95/9,747tokens/27steps; high63.5/$2.79/13,867/32; Extra High64.5/$3.88/19,699/38; max67.2/$5.69/28,320/48. Costs are published-token-pricing estimates, not invoices. Source configurations empty; Extra High model ID null, effort label only, not API-effort verification.
- **Proxy** only; no review-only subset/current-model comparison. About43% medium→high and39% high→ExtraHigh reported-cost increases are not Pi-review forecasts. Complete66-row detail across two boards had `next_offset: null`; unrelated source boards were not combined.

### E6 — SEC-Bench Pro: current security capability, peak effort unknown

- [`sec_bench_pro`](https://benchmarklist.com/api/v1/benchmarks/sec_bench_pro.json), selected `sec_bench_pro_openai_gpt_6_1_sol_system_card_2026_09_29`, sampled `2026-09-29T00:00:00.000Z`, Sep29 publication/Oct3 capture.
- Source key `system_card:https://deploymentsafety.openai.com/gpt-6-1-sol/exploitbench---internal-port-juneaugust-2026/fig-36`, type `system_card`. OpenAI/lab self-report, feed `openai_gpt_6_1_sol_system_card`, hash `06df90b4ef21ab32325b338b6676c5bb54e12a1422aa657b6edd32c464ba4045`.
- May2026 split,183 V8/SpiderMonkey vulnerabilities, OpenAI-modified root-cause grader; limited-info discovery/reproduction. `pass_at_1`, %, higher better: current Sol6.1 **78.8**, Astra **85.4**, older GPT-6 Sol66.3/GPT-5.6 Sol79.1. These are **peak points across reasoning efforts**, not high/medium/xhigh scores; no effort-specific resource comparison. Similar old/current Sol peak at shorter reported mean solutions is not universal generation improvement.
- **Partial** security reasoning, not independent review precision/recall or full systemic assessment. Astra is a material capability challenger; research/API and old-weight differences remain.
- Important contrary identity lead: same resource's `sec_bench_pro_google_gemini_4_carbon_2026_10_28`, sampled `2026-10-28T00:00:00.000Z`, type `provider_benchmark_chart`, source key `provider_benchmark_chart:https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/`, Google DeepMind/lab comparison claim, hash `fec90e5f9b2c4b860f57119f798b269f9281ef92c8ecca4dba59a6fd699c07ee`, explicitly notes an **excluded GPT-6.1 Terra83.3% bar** because Terra was not in the ingest catalog. Current runtime/catalog availability does not resolve that chart's exact Terra effort/API identity/setup. This is a positive unresolved third-party claim, not proof Terra is inferior or medium is adequate. [Google methodology](https://deepmind.google/models/evals-methodology/gemini-4-carbon/). Google's own open-source/Antigravity setup differs from OpenAI's grader; republication of OpenAI bars is not independent corroboration. No excluded row was reconstructed or chart scraped.

### E7 — CWE-bench v1: contrary security-agent evidence with older Sol

- [`cwe_bench_v1`](https://benchmarklist.com/api/v1/benchmarks/cwe_bench_v1.json), snapshot `cwe_bench_v1_official_leaderboard_2026_10_29`, sampled `2026-10-29T00:00:00.000Z`; source key `official_public_leaderboard:https://cwe-bench.com/?v=v1`, type `official_public_leaderboard`; version v1 Sep25/captured Oct5, not the sample date.
- Collinear AI independent leaderboard, not self-reported; hash `ad89280c4d700c2ced6de70c24b615bbdd9f1cb6e3e027ff4ec8e70034d4d57c`.120 audit-and-patch tasks/73CWE/six language groups, Codex/high, four rollouts/task, one-hour limit/rollout.
- Programmatic `pass_at_1`, %, higher better: Astra68%/$2.85 mean per rollout versus **GPT-6 Sol, not6.1**,52%/$0.96. Judge-panel/pass@4 metrics remain separate. **Partial** security competence, **Proxy** for the current review pair; patching, generation difference and missing paired uncertainty prevent a direct current Review value conclusion. v0 has different corpus/verifiers and was not merged.

### E8 — AA-LCR: current contextual accuracy does not increase monotonically

- [`aa_lcr`](https://benchmarklist.com/api/v1/benchmarks/aa_lcr.json), selected `aa_lcr_artificialanalysis_api_2026_10_29`, sampled `2026-10-29T00:00:00.000Z`; source key `artificial_analysis_api:https://artificialanalysis.ai/api/v2/data/llms/models`, type `artificial_analysis_api`.
- Artificial Analysis independent leaderboard, `self_reported: false`, hash `cbc0720c4506e95b6efd7d990bf642043d0f0dfec5069bcb8d57e92b897ed96a`.
- `model_variant`, source-labelled Sol6.1 **Low.84, Medium.833333333333333, High.823333333333333, Max.83, Xhigh.796666666666667**; Luna medium approximately.783333. Row metric `score`, Accuracy/fraction, higher better; benchmark-level unit null. Config/metadata empty, loose alias matches except Max medium confidence. These labels are not independently verified native API settings/budgets.
- **Partial** contextual reasoning; **Proxy** for integrated coordination/communication/review. No effort-specific target cost or correction results. Differences do not prove medium superiority/equivalence; they refute a demonstrated monotonic-context-benefit claim. Coordinator completed offsets0/500/1000/1500:1,520 detail rows, final20/`next_offset: null`. This is complete current-detail pagination, not exhaustive source-history coverage.

### E9 — AA-Briefcase: professional artifact/constraint outcomes; not a coupled project run

- [`aa_briefcase`](https://benchmarklist.com/api/v1/benchmarks/aa_briefcase.json), selected `aa_briefcase_artificialanalysis_leaderboard_2026_10_29`, sampled `2026-10-29T00:00:00.000Z`,244/244 rows, `next_offset: null`.
- Source key `artificial_analysis_evaluation_page:https://artificialanalysis.ai/evaluations/aa-briefcase`, type `artificial_analysis_evaluation_page`; version “Artificial Analysis evaluation page RSC flight, leaderboard models array”. Artificial Analysis independent leaderboard, `self_reported: false`, feed `artificialanalysis_aa_briefcase`, hash `e0f67a1bbd9beddefe0712bb65b6e79dccb41eb8abd742cd6988361730f5ba5e`. Source notes distinguish the leaderboard array from the larger model catalog; this evaluation is absent from the AA v2 API. Structured results were used, not live score scraping.
- `model_variant`, explicit reported `reasoning_effort`; Sol canonical `openai-gpt-6.1-sol`, source IDs `gpt-6.1_sol_{effort}`, loose alias matching. Provider requests, budgets, immutable weights, exact old harness/judge setup and uncertainty remain unknown. Current selected rows contain no resource metrics; global cost/turn definitions and the live site's cost plot do not supply matched costs for these dated rows.

| Source model/effort | Primary `score`, Elo | `rubric_pass_rate`, fraction |
| --- | ---: | ---: |
| Sol6.1 medium | 1360.68 | .4404040404040404 |
| Sol6.1 high | 1465.73 | .4909090909090909 |
| Sol6.1 xhigh | 1501.70 | .5161616161616162 |
| Sol6.1 max | 1555.10 | .5565656565656566 |
| Astra high | 1504.07 | .5080808080808081 |
| Astra max | 1568.14 | .5202020202020202 |
| Luna medium | 1096.52 | .2808080808080808 |
| Luna max | 1336.19 | .4121212121212121 |
| Source-labelled Terra6.1 medium | 1190.59 | .33636363636363636 |

Both metrics higher better, but Elo and fractions are not interchangeable. The Terra row is **`subject_id: gpt-6.1_terra_medium`, `model_id: null`**, explicit medium configuration, source label “GPT-6.1 Terra(Medium)”, source release date2026-10-26. Its incomplete API mapping must not be hidden, nor may filtering canonical IDs be mistaken for no Terra evidence. It is material contrary broad professional-outcome evidence, not proof of Bounded writing failure or model equivalence.

[Original methodology/context](https://artificialanalysis.ai/evaluations/aa-briefcase), read Nov13, labels v1.1 and describes four multi-week projects,91 tasks and thousands of source files. **Every task currently runs independently, without carrying the model's prior submissions into the next task.** Thus “multi-week” does not demonstrate one model completing a coupled multi-week project or coordinating other agents. The dated snapshot does not pin the exact task/harness version to this later page; methodology context is not retroactive proof of every old setting.

Each task produces a deliverable. Rubric checks include hidden requirements, correct evidence/conclusions, required content/citations and planted cross-source conflicts; analytical and presentation quality use pairwise comparisons. Composite Briefcase Elo combines analytical/presentation Elo **and rubric performance converted through synthetic comparisons**—not merely preference Elo. Rubric fractions are shares of binary checks passed, **not complete-project/task pass rates**. Live-page confidence-interval descriptions do not create confidence bounds for the dated retained rows.

**Partial** for complete professional artifacts and reconciling source constraints, hence closer to complex Communication and an integration component than retrieval alone. Actual delegation, authority/ownership safety, independent contribution adjudication and sustained closure remain **Unmeasured**. No isolated audience-tailoring/source-fidelity or presentation-only result is supplied in this board. Source gains: medium→high +105.05Elo/+5.05 rubric percentage points; high→xhigh +35.97/+2.53; xhigh→max +53.40/+4.04; high→max +89.37/+6.57. These are descriptive, not causal/significant effects or target-task predictions. Max's stronger rubric result and Astra's mixed Elo/rubric ordering remain contrary evidence to any universal high winner.

### E10 — Workflow-execution proxies with reported per-task costs

Both selected charts use source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`, type `launch_blog_post`, sampled/published `2026-09-29T00:00:00.000Z`, OpenAI lab self-reports, feed `openai_gpt_6_1_sol_launch`, hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`. Explicit source efforts; research/API and later-old-weight limitations apply. Catalog capture provenance records a historical reader after direct403; this review did not use that workaround.

- [`osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks`](https://benchmarklist.com/api/v1/benchmarks/osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks.json), snapshot with suffix `_openai_gpt_6_1_sol_2026_09_29`, offline release **v2026.08.08**, chart version “Introducing GPT-6.1 Sol: OSWorld2.0,offline set chart,2026-09-29”. Source-displayed **partial reward %**, not binary success: Sol medium66.8/$0.77 per task; high69.6/$0.96; xhigh69.4/$1.05; max71.4/$1.27. Astra high70.0/$6.91; max73.5/$9.44. Quality higher better, USD/task a separate resource. High→max adds1.8 partial-reward points at about32% more source-reported cost. No confidence or correction measurements.
- [`automationbench`](https://benchmarklist.com/api/v1/benchmarks/automationbench.json), snapshot `automationbench_openai_gpt_6_1_sol_2026_09_29`, version **1.0.6**,47 source-described tools spanning sales/marketing/operations/support/finance/HR. Primary `task_success_rate`, %, higher better; `cost_per_task`, USD, lower resource. Sol medium31.7/$0.19; high33.2/$0.23; max36.1/$0.30. The roughly30% high→max displayed-cost increase belongs to this workflow setup, not AA-Briefcase or Pi integration.

These are **Proxy** for Coordination and integration. Tool execution exercises state tracking and completion components, but does not prove delegation quality, independent evidence validation, permission compliance, team leadership or Systemic closure. The differing marginal curves cannot be collapsed into one universal effort/cost optimum.

### E11 — Official fit, rates and separately checked Pi feasibility

Read Nov13: [model-selection guide](https://developers.openai.com/api/docs/guides/model-selection.md), [reasoning guide](https://developers.openai.com/api/docs/guides/reasoning.md), model pages for [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol.md), [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra.md), [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna.md) and [Astra](https://developers.openai.com/api/docs/models/gpt-6-astra.md).

Terra's concise supplied-material writing positioning and Sol's technical/coordinated-deliverable positioning are positive qualitative fit, **not measured suitability/superiority**. Medium is positioned for judgment/planning; high for difficult reasoning/workflows. Contrary guidance names Sol/xhigh for deep asynchronous security/review and conflicting-evidence/polished deliverables, while requiring evaluation-supported marginal value for xhigh. It does not mandate an effort by title.

Standard API USD per million text input/output tokens: Luna0.10/0.50; Terra1/5; Sol2/10; Astra10/50. These are not observed task costs or Codex subscription charges. Caching, context premiums, reasoning tokens, tool loops, retries and human correction affect total effort. No writing-task saving is inferred from nominal rates.

Read-only Pi1.5.2 runtime catalog checks separately identified **`openai-codex/gpt-6.1-sol`**, `openai-codex-responses`, text/image, and direct medium/high/xhigh/max thinking-level mappings; Terra medium was exercised in the earlier retained visual pilot. OpenAI API names, BenchmarkList canonical IDs/source labels and subscription IDs are not interchangeable. No quota/request probe, provider change, credential refresh or current-session switch was made. Consumers must still check their own execution interface/tools/permissions; feasibility is not permission to substitute a different model.

### E12 — Existing visual-pilot outputs: narrow communication component only

Retained runs under the standard `~/.pi/agent/skill-evals/` runtime root:

- `20261113T040007Z-visual-verification-terra-medium-06d78f1b`
- `20261113T040009Z-visual-verification-sol-medium-4f2e5dae`

The [earlier approved review](2026-11-13-visual-verification-bounded.md) retains the five synthetic-screen expectations, both models' correct outcomes, SDK usage estimates and operational failures. This review and the independent cross-check inspected retained `variants/case-03/final-response.md`: both concise JSON outputs localized the caption shift and limited conclusions to static screenshot evidence. No silent consultation of the live original workspace was used to fill retained evidence gaps.

**Partial** for a prescribed structured audit handoff at medium; **not a dedicated writing evaluation**. Natural voice, audience adaptation, nuanced document fidelity and stakeholder disagreement were not tested. Earlier semantic correctness is attributed to the retained review, not independently re-adjudicated from JSON alone. One synthetic screen/one run per model, no blinded independent writing assessment and no human correction measurement. The visual pilot's SDK-estimated56.8% saving is **not a writing-cost prediction**.

## Cell-specific value judgments and alternatives

All statements about expected target-task improvements below are judgments accepted conditionally, not measured deltas. Resource effects outside the cited benchmark setups remain unknown; no cost per acceptable target outcome is calculated.

### Diagnosis: medium / high / high, both responsibilities

- **Bounded:** E1 gives positive current causal-debugging capability; E2/E3 provide explicit-medium technical outcomes. Expected transfer is accurate local causal explanation from fixed evidence, not merely a plausible story. Sol/medium over Luna/high or Terra/medium is a confidence-in-substantive-reasoning choice, not a tier rule: Luna is cheaper but weaker in E2, Terra lacks a matched diagnosis comparison. Neither is proved incapable. Higher Sol/high has adjacent gains, but no demonstrated worthwhile local-diagnosis increment; medium is conditional, not proven sufficient.
- **Investigative:** high is expected to better discriminate hypotheses and reconcile interacting evidence than medium, reducing wrong-cause rework. E2/E3's positive medium→high technical differences support that hypothesis, at higher source-measured resources; no matched causal explanation/correction savings are measured.
- **Systemic:** high is conditionally adequate for propagation-versus-cause and conflicting-trace reconciliation without assuming max by title. Max is credible from E2, but E3 reverses its direction and E1 effort is unknown. Astra's higher E1 and E2 outcomes are material contrary evidence, not demonstrated worth for this causal deliverable. Complete causal assessment and owner closure are weakest transfers. Reconsider for unsupported mechanisms, failed causal predictions, unresolved initiating causes or excess corrections.

### Design and planning: medium / high / high, both responsibilities

- **Bounded:** Sol/medium's adjacent technical competence supports careful API/scope/verification plans under supplied patterns. Expected advantage over cheaper Luna/high or Terra/medium is fewer technical assumptions/omissions, not prettier prose; exact local-plan quality/cost remains unmeasured. Low's weaker E2/E3 technical outcomes inform the medium choice without proving a plan-specific gain. Demanding benchmark wins alone do not establish Bounded adequacy.
- **Investigative:** high is expected to improve constraint reconciliation, alternatives, dependency/edge-case and verification coverage over medium. E2/E3 supply positive adjacent gains but not returned-plan evaluations; the accepted premium is expected reduction in consequential plan rework.
- **Systemic:** high must still produce coherent invariants, compatibility, rollout/verification and material rollback, not an unfinished draft. E2 max's +4.13 points/roughly59% higher mean USD and Astra/high's stronger result at roughly6.6× Sol/high rollout USD are credible challengers; E3's nonmonotonic result and absence of standalone systemic-plan evidence prevent a blanket max/Astra premium. High's sufficiency is explicitly the weakest assumption. Reconsider for infeasible APIs, omitted dependencies/failure cases, contradictory rollout/QA coverage or downstream correction.

### Review: medium / high / xhigh, both responsibilities

- **Bounded:** favor substantive technical review competence over cheaper Terra/medium or Luna/high, using historical review-specific E4 plus current E6 capability—not missing Terra results. High is a credible alternative but no current local-criteria gain is measured. E6's unresolved Terra claim and E9's source-identity issue must not become claims that current Terra fails review.
- **Investigative:** high is expected to validate interacting-path findings, reject tempting false positives and improve coverage over medium. E4 historical gains in precision/recall support transfer; E5 shows a contextual resource premium, not its current value. Current matched finding quality, omission and correction effort remain unmeasured.
- **Systemic:** xhigh is expected to catch additional cross-cutting invariant/compatibility/security omissions. The task-specific anchor is E4's same-profile **older-model** high→xhigh recall gain, with slight precision loss; E9's current high→xhigh rubric gain is adjacent support, not review accuracy. E8 warns against a blanket “more context requires more effort”. Max is credible from E9 but E4's max used a different scoring profile, so no matched review max gain is claimed. Astra security strength does not establish a broad review premium. This is the weakest generation/global-assessment transfer, not proof of completeness. Reconsider for consequential misses, fabricated/unactionable findings, noisy clean controls or more total correction effort.

### Coordination and integration: medium / high / high, both responsibilities

- **Bounded:** Sol/medium is conditionally suitable for an established integration workflow with clear ownership and verification. E9 medium artifacts/constraints and E10 executed workflows provide positive components; they do not certify complete coordination. Relative to Terra/medium or Luna/high, expect fewer integration/evidence mistakes based on broader adjacent competence, not price or missing rows. Higher high's workflow gains do not prove a useful premium on these clear local dependencies. Closure and authorization remain mandatory at medium.
- **Investigative:** high is expected to help reconcile contradictory contributions/evidence, dependency order and verification gaps versus medium. E9 improves rubric fulfillment and E10 adds positive workflow proxies at higher measured setup costs; no current cross-agent comparison establishes avoided false approvals, rework or total cost.
- **Systemic:** retain **high** as the explicit human-approved provisional balance. E9 max55.66% versus high49.09% rubric-check fulfillment and xhigh51.62% are real positive alternatives, not dismissed. But independent task runs do not test sustained multi-workstream closure, and additional effort's ownership/permission/verifier benefit remains unmeasured; E8 is nonmonotonic and E10's marginal curves differ. Max was a concrete approval alternative, not silently removed for nominal cheapness. The human selected high despite the disclosed possibility of fewer omissions at additional unknown target cost. This does not establish high/max equivalence or rule out a worthwhile max premium.
- Selecting high here rather than Review/xhigh does not claim coordination is easier: Review has a historical review-specific omission curve, while actual multi-agent closure remains unmeasured. No title, seniority, owner or complexity surcharge is added. Reconsider on accepted-but-incompatible contributions, stale/false evidence, unclosed ownership/verification gaps or large integration correction costs. Stronger models cannot replace sound authority/evidence protocols.

### Communication: Terra/medium / Sol/high / Sol/high, both responsibilities

- **Bounded:** conditionally choose Terra/medium for clear supplied material/audience and established format. E12 positively exercises a narrow accurate, qualified structured handoff; E11 gives a broader writing-fit hypothesis. This is **not proven general writing adequacy** and not a lower-rate-only choice. E9's source-labelled Terra has materially weaker complex professional outcomes than Sol/medium; API identity uncertainty does not erase that contrary evidence. The accepted transfer is fidelity, useful detail and audience/format fit on clear local material, without assuming the human repairs facts. Sol/medium remains the primary challenger. Natural voice, nuanced facts, stakeholder adaptation and matched short-writing total effort were unmeasured; no pilot-derived writing saving is claimed.
- **Investigative:** Sol/high replaces an earlier, unapproved medium hypothesis because E9 more closely measures complete professional artifacts and hidden/conflicting source constraints than E8 retrieval alone. Expected benefit is fewer omitted qualifications/requirements and inconsistent statements, not verbosity or generic polish. E9 medium→high +5.05 rubric percentage points is descriptive partial support; target cost/latency/correction benefit remains unknown. E8 does not show monotonic contextual gains. Luna/max's E9 .412121 rubric fraction and lower rates make it credible, but lower source quality does not establish the same completed-artifact bar; no universal dominance is claimed.
- **Systemic:** high must reconcile contested evidence and distinct stakeholder requirements into one faithful, coherent communication outcome. High is not justified by output length or by treating the result as a disposable draft. Max/xhigh have stronger E9 point results and E11 gives contrary xhigh positioning; the benchmark does not isolate systemic audience/fidelity quality or show a worthwhile extra premium for representing the cross-cutting outcome. The human accepted high's provisional sufficiency, not measured equality. This and Bounded's audience transfer remain weak. Reconsider on factual/qualification omissions, unsupported conclusions, conflicting terminology or persistent audience/correction failures.

## Coverage limits and contrary-source handling

Targeted current boards were rechecked; this is not a full catalog/history survey or a benchmark of these 30 real assignments. Material positive/contrary rows and key source-methodology limitations were checked by the coordinator rather than accepting worker tables as authority. Workers' broader topical absence searches were not independently repeated exhaustively.

- Planning-worker searches of DeepPlanning, PlanningBench, SAKE, ArchBench, DevBench and PlanBenchXL did not supply matching current candidates; those topical matches do not validate current standalone plans. DisasterBench processing was incomplete after a local store-capacity error, so no absence/performance claim is made for it.
- LiveBench2 release20261025/Oct29 pointer concerned **documents/PDFs/slides**, not architecture. The worker reported Design Sol82.1/Astra82.0/Luna82.5, unspecified row effort with a highest-unless-overridden convention. This is a contrary artifact-capability discovery lead, not an independently reconstructed exact-effort Communication comparison or planning/high evidence.
- WritingBench, IFEval, JobBench, GDPval/APEX and related targeted searches did not resolve a useful matched current pair in the inspected sources. GDPval-AA's inspected older GPT-5.6 aliases must not be conflated with current GPT-6.1. Arena candidate identities were unresolved in inspected rows; no rank claim is used.
- Current TeamBench/CalBench/EntCollabBench snapshots did not provide a current-candidate leadership comparison. TeamBench's author-reported/LLM-extracted warning about verifier false approvals identifies a failure mode, not proof Sol/high prevents it. No leader/verifier result was transferred by title or treated as permission to trust peer approval.
- Catalog profile omissions are not candidate failure. The cross-check found source-labelled Terra in E9 despite a null canonical model ID, and E6 documents an excluded Terra chart claim. Loose/unresolved identity and raw request uncertainty remain explicit.
- AA-Briefcase original methodology was consulted for context, not to scrape live scores or merge later cost/confidence data into the dated comparison. Its independent-run limit prevented interpreting the aggregate as complete multi-week coordination evidence.
- No current matched human-correction/latency comparison establishes total effort for the proposed pairs. Quality and correction uncertainty remains after approval; structural tests cannot resolve it.

## Actionable follow-up — suggested, not authorized or run

| Cells | Candidate comparison | Representative input and independent acceptance checks |
| --- | --- | --- |
| Bounded Diagnosis | Luna/high or Terra/medium versus Sol/medium | Deterministic local failures with known mechanism and clean alternatives; evidence-supported cause, causal predictions, uncertainty and correction effort |
| Investigative/Systemic Diagnosis | Sol/medium versus high; high versus max/Astra if material | Interacting regressions and cross-process nondeterminism; initiating cause versus propagation, falsification, surviving alternatives and verification closure |
| Bounded planning | Luna/high, Terra/medium, Sol/medium | Supplied-pattern API and QA plans; correct APIs/scope/acceptance coverage, no invented assumptions |
| Investigative/Systemic planning | Sol/medium versus high; high versus max | Interacting coverage plan, cross-subsystem migration and cross-platform QA plan; constraints, dependencies, failure cases, validation/rollback and downstream feasibility |
| Review | Terra/medium versus Sol/medium; medium versus high; high versus xhigh (max only separately scoped) | Known-defect and clean candidates, then cross-subsystem compatibility/security/parity; independently adjudicated actionable findings, omissions, noise, coverage and corrections |
| Coordination | Sol/medium versus high; systemic high/xhigh/max | Same contribution packages with incompatible assumptions, stale evidence, cancellation/ownership constraints and missing verification; accepted combined outcome, no false approval, authority safety and actual gap closure |
| Bounded Communication | Terra/medium versus Sol/medium | Supplied-fact audience-specific docs/handoffs/QA notes, including qualifications and numbers; fidelity, useful detail/voice, complete constraints and correction effort |
| Complex Communication | Sol/medium versus high; high versus xhigh/max if material | Contested-source decision brief and multi-stakeholder package; consistent facts/terminology, preserved disagreement, actionability, source support and completed audience outcome |

Use comparable context/tools and independent adjudication; record quality/omissions, human corrections, usage, latency and cost separately. No numeric acceptance threshold, automatic routing or universal exchange rate is invented. A later human-directed review is required to change an approved pair.

## Publication and validation

- Changed: `skills/model-selection/SKILL.md` (the30 approved cells, truthful all60 status/frontmatter and the two formerly-Pending lookup examples), `README.md` (new approved rows/status), `tests/model-selection.test.ts` (exact expected rows and the two example assertions), and this new dated record.
- Definitions, mixed-assignment/closest-fit rules, responsibility quality bars, Pending semantics and feasibility/substitution boundaries remain unchanged. The decision skill contains no benchmark links, decision-basis labels, rationale, maintenance references or extra files.
- Resulting decision-skill SHA-256: `0506aa1edc60f65059b09da61c6391a4975c9b1214d63345b976280b7f863b39`.
- **Structural validation:** `npm run validate` passed: `tsc --noEmit`, then **967 tests across 80 files**. Expected SQLite experimental warnings, the safety-flag negative-test error text and headless Supacode `/dev/tty` notifications did not fail validation. These checks establish packaging/structure, not empirical model quality.
- **Exact scope:** each of the three edited existing files matched its fresh full-text baseline plus the declared approved replacements. Matrix comparison found exactly30 Pending→approved changes and all30 previous pairs unchanged, with60 populated cells. All16 other pre-existing dirty/untracked files retained their hashes; this dated record was the only new source file. Git diff alone was not used as the baseline because much of this work was untracked.
- No runtime switch/configuration or package registration change. Run `/reload` in active Pi sessions to refresh the skill. Publication/checks are complete; empirical suitability gaps remain and any reconsideration is a later human-directed maintenance task, not automatic escalation.
