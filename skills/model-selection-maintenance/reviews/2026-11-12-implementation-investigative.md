# Initial Implementation mappings: Investigative

## Review identity and scope

- Review date: 2026-11-12.
- Status: applied — both approved mappings, necessary status/docs/test updates, and this record are complete; final package validation passed.
- Trigger: human request, “Propose initial Implementation mappings,” followed by a request to reconcile FrontierCode before approval.
- Reviewed cells: Implementation × Bounded / Investigative / Systemic × Specialist / Outcome owner. Only the two Investigative cells were approved for publication.
- Candidates: GPT-6 Luna, GPT-6.1 Terra, GPT-6.1 Sol, GPT-6 Astra; GPT-6 Sol appeared as a comparison model. This was targeted evidence discovery, not an exhaustive OpenAI catalog ranking. Cyber-specialized models and non-Implementation families were excluded from mapping proposals.
- Prior relevant review record: none. No retained reviewed-through baseline existed. Sources were retrieved on 2026-11-12; their individual sampling dates below are not the retrieval date.
- Source: `skills/model-selection/SKILL.md`, relative to the package root.
- Baseline SHA-256 (entire source file, including working-copy content): `0c781a4244bfd3a59f9a93d0873073e32b2a1f35474001364a325d879ae914bc`.
- Git HEAD at publication: `845743b4123ffe94f606be0bc9bd99c40849c758`. The source skill and its maintenance companion/tests were untracked, and README/ROADMAP had pre-existing edits; HEAD alone does not identify this baseline.
- Baseline Implementation row: `| Implementation | Pending | Pending | Pending | Pending | Pending | Pending |`.
- Baseline was re-read and its digest rechecked after approval; it still matched. No reconciliation of intervening matrix changes was required.

### Representative assignments and acceptance

- Investigative Specialist: implement a regression fix or feature with interacting edge cases, discover relevant codebase constraints, add meaningful tests, and hand off a complete defined contribution.
- Investigative Outcome owner: deliver that change while closing integration and verification gaps and resolving conflicting results within the assigned outcome.
- Acceptance considered: working requested behavior, appropriate tests, preserved existing behavior, codebase conventions, and scope discipline. These are qualitative acceptance considerations, not an invented numerical pass threshold or a demonstrated guarantee of either model.
- Bounded comparison target: a specified local change following established patterns, with its tests. No representative comparison established whether Luna/Terra suffices or Sol's premium is useful for that work.
- Systemic comparison target: a migration or refactor requiring cross-cutting compatibility and behavioral-parity checks. Demanding coding tasks do not automatically establish this classification.
- The human supplied no numerical cost, latency, or quality threshold. Approval accepted Sol/high as provisional, not as an established optimum. No universal cost/quality exchange rate was assumed.

## Evidence

All structured benchmark resources below were retrieved on 2026-11-12 through the documented bounded public HTTP fallback. No BenchmarkList site tool or configured equivalent MCP tool was available. No browser, new connection, paid comparison, or benchmark execution was used. Latest-detail responses for the cited benchmarks returned `next_offset: null`; historical results were not exhaustively reviewed. Limited discovery/recent-update queries were not treated as full-catalog coverage.

### E1 — DeepSWE 1.1, OpenAI's effort/cost chart

- Stable benchmark ID: `deepswe_1_1`; primary metric `pass_at_1`, unit `%`, higher is better. This measures software-engineering task resolution, not mergeability or complete ownership.
- Structured resource: <https://benchmarklist.com/api/v1/benchmarks/deepswe_1_1.json>.
- Snapshot: `deepswe_1_1_openai_gpt_6_1_sol_2026_09_29`.
- Source board/key: `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`.
- Source URL: <https://openai.com/index/introducing-gpt-6-1-sol/>; source type `launch_blog_post`.
- Sampled/published: `2026-09-29T00:00:00.000Z`; retrieval: 2026-11-12.
- Evaluated model ID: `openai-gpt-6.1-sol`, labeled GPT-6.1 Sol; `subject_type: model_variant`. Exact immutable model snapshot is unknown. Subject IDs use `openai-gpt-6.1-sol__effort-{effort}`.
- Provenance: publisher OpenAI; `publisher_kind: lab_self_report`; `self_reported: true`; feed `openai_gpt_6_1_sol_launch`; source hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`; chart title DeepSWE, anchor `deepswe`; system card <https://deploymentsafety.openai.com/gpt-6-1-sol>.
- The catalog retains exact embedded chart values, not pixel digitization. Its source capture was rendered DOM through a reader on 2026-10-03 after direct OpenAI access failed. Our direct fetch also returned HTTP 403; we did not independently revalidate that launch chart on the live page.

| Effort | Displayed pass@1 | Displayed USD/task | Embedded score fraction | Embedded cost |
| --- | ---: | ---: | ---: | ---: |
| medium | 73.0% | $0.42 | 0.7301 | 0.4196 |
| high | 75.2% | $0.65 | 0.7522 | 0.6461 |
| xhigh | 71.9% | $0.79 | 0.7190 | 0.7886 |
| max | 71.9% | $1.57 | 0.7190 | 1.5711 |

- These are reported evaluation costs, not observed Pi/subscription charges or cost per acceptable human outcome. Cost is row metadata, not a defined primary metric of this catalog benchmark.
- Setup limitations: exact harness/version, tools, trial count, budget, uncertainty, and latency for these chart rows are unknown. Do not borrow the independent DataCurve board's setup to fill those gaps. OpenAI says evaluations ran in its research environment or API, may differ from production ChatGPT, and older comparison models may reflect later versions.
- Current source check: <https://deepswe.datacurve.ai/artifacts/v1.1/leaderboard-live.json> was accessible and still generated at `2026-09-22T06:27:15.860279+00:00`. It contained no GPT-6.1 Sol rows, so it does not independently replicate E1. Its Astra effort curve must not be substituted for Sol's.
- Our relevance judgment: Partial for both Investigative Implementation cells. It exercises implementation and discovery, but does not independently establish test quality, scope discipline, ownership closure, or transfer to Pi.

### E2 — FrontierCode 2.0, Cognition's independent evaluation

- Stable benchmark ID: `frontiercode_2`.
- Structured resource: <https://benchmarklist.com/api/v1/benchmarks/frontiercode_2.json>.
- Snapshot: `frontiercode_2_cognition_official_2026_10_30`.
- Source board/key: `official_benchmark_data:https://cognition.com/data/frontier-code-2.0/data.json`.
- Source URL/current structured data: <https://cognition.com/data/frontier-code-2.0/data.json>; row source type `official_benchmark_data`.
- Source methodology: <https://cognition.com/blog/frontier-code-2.0>; current board: <https://cognition.com/frontiercode>. Both were accessible and read for methodology/context.
- Sampled: `2026-10-30T00:00:00.000Z`; original artifact capture precision `2026-10-30`; retrieval/live recheck: 2026-11-12. Exact run dates are unknown.
- Provenance: Cognition; `publisher_kind: independent_leaderboard`; `self_reported: false` for the OpenAI rows; feed `frontiercode_2_cognition_official`; captured data hash `85b38c86839bf3da10228c928c222823f6a9fe155492df7bb3b651a202f96ab2`, byte count 34169. The current dataset includes additional models; comparison of the scoped Sol/Astra score, correctness, cost, tokens, flagged rate, and duration fields found no changes from the retained snapshot.
- Setup: 132 private tasks, benchmark version 2.0, native `codex` harness for the compared OpenAI rows. Exact harness version, model snapshot, general trial count, run budget, and confidence intervals are unknown. Five-run example visualizations are not proof of the full-suite trial count. Internet use for documentation is allowed, but consulting solution-bearing sources is detected and zeroed.
- Primary metric `score`, sourced from `new_score`: a weighted aggregate of rubric items, scaled to `%`, higher is better. Failure of blocking criteria yields zero. It is not the percentage of tasks merged or a pass@1 success rate. Secondary `correct_rate` comes from source `correct` and remains a separate metric; do not relabel it as the primary score.
- Mean cost is USD per rollout at list API pricing, including public discounts. Mean tokens are supplied; latency is null for the scoped rows. Cost is reported resource evidence for this evaluation, not a current-user billing estimate or total correction cost.
- Evaluated stable IDs: `openai-gpt-6.1-sol` and `openai-gpt-6-astra`; `subject_type: model_variant`. Subject IDs use `{model_id}__effort-{effort}__agent-harness-codex`. These are model-plus-harness results, not base-model guarantees.

| Model | Effort | Primary score ↑ | Correct rate ↑ | Mean USD/rollout | Mean tokens | Flagged rate ↓ |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| GPT-6.1 Sol | medium | 29.58% | 32.27% | 0.492 | 15686 | 1.36% |
| GPT-6.1 Sol | high | 34.82% | 38.03% | 0.647 | 22419 | 1.52% |
| GPT-6.1 Sol | xhigh | 32.33% | 35.30% | 0.695 | 24789 | 1.67% |
| GPT-6.1 Sol | max | 38.95% | 42.27% | 1.029 | 41479 | 1.67% |
| GPT-6 Astra | high | 38.31% | 41.36% | 4.277 | 18433 | 2.42% |
| GPT-6 Astra | max | 42.77% | 46.21% | 6.676 | 36354 | 2.27% |

- Task relevance: maintainer-authored tasks assess functional correctness, implied requirements, meaningful tests, scope, repository conventions, and smooth integration. Thoroughness includes sibling bug paths and unstated-but-existing input support. Our judgment is Direct for these Investigative Implementation activities, Partial for the full responsibility-specific assignments and transfer to Pi. Ownership does not independently justify a different effort.
- Material limitations: private tasks/rubrics prevent independent reproduction; Cognition is also a model vendor, though these OpenAI rows are not OpenAI self-reports. No published uncertainty or scoped per-task high/max failure analysis was reviewed. Pooled blocker-category charts across four models are not Sol-specific evidence of why max beats high.
- Source warns against assuming monotonic effort gains. Its PostHog example shows Astra at low fixing a queue race while preserving a public API, whereas higher-effort rewrites can break that API. This illustrates a failure mode, not a general low-effort recommendation.
- Version separation: `frontiercode` 1.1 Main/Extended and `frontiercode_2` have different tasks/grading. The older Astra 64.5% Extended score cannot be compared with Sol's 38.95% on 2.0. No GPT-6.1 Sol row was found in the reviewed 1.1 snapshots. Repeated vendor republications of earlier rows are not independent corroboration.

### E3 — SWE-Bench Pro V2, independent capability context

- Stable benchmark ID `swe_bench_pro_v2`; resource <https://benchmarklist.com/api/v1/benchmarks/swe_bench_pro_v2.json>.
- Snapshot `swe_bench_pro_v2_scale_labs_2026_10_29`; source key `official_public_leaderboard:https://labs.scale.com/leaderboard/swe_bench_pro_public_v2`; source type `official_public_leaderboard`.
- Source: <https://labs.scale.com/leaderboard/swe_bench_pro_public_v2>; methodology <https://labs.scale.com/blog/swe-bench-pro-v2>. Both current pages were accessible for context on 2026-11-12.
- Sampled `2026-10-29T00:00:00.000Z`; retrieved 2026-11-12.
- Provenance: Scale Labs; independent leaderboard, not self-reported; feed `swe_bench_pro_v2_scale_labs`; source hash `50d43d726e6d5d53cebba42e8eba76ef0711914710b11307d6dab561b70aebd3`; entries hash `e8f000c1b66694fb16164e1fdb4ad272f28a746eb80fdc726ddd07c8f3eb389d`.
- Primary `score`: Pass@1 resolve rate, `%`, higher is better. Public version V2, all 642 tasks across 11 repositories; one attempt per task, 250-turn limit, cost uncapped. Agent phase can access only the model endpoint; diffs are re-graded on pristine images. The separate 51-task Hard subset is excluded.
- `openai-gpt-6.1-sol`, model variant, mini-swe-agent/xhigh: 96.11% with reported CI half-width 1.24 percentage points. Subject `openai-gpt-6.1-sol__effort-xhigh__agent-harness-mini-swe-agent__dataset-subset-public__dataset-version-v2`.
- `openai-gpt-6-astra`, model variant, Codex/high: 96.9% with reported CI half-width 1.1 percentage points. Subject `openai-gpt-6-astra__effort-high__agent-harness-codex__dataset-subset-public__dataset-version-v2`.
- Exact immutable model/harness versions, resource usage, and correction costs are unknown. Different harnesses and efforts prevent a clean model comparison or equivalence claim. Scale explicitly notes that training-time public exposure may contribute to near-ceiling public scores; network locking does not remove memorization.
- Our relevance: Partial for Investigative Implementation capability; does not establish the approved high-effort pair or full ownership guarantees. Not evidence that Astra's premium is or is not worthwhile.

### E4 — SWE-Marathon v1.1, dated contrary evidence to automatic Astra escalation

- Stable benchmark ID `swe_marathon`; resource <https://benchmarklist.com/api/v1/benchmarks/swe_marathon.json>.
- Snapshot `swe_marathon_v1_1_official_2026_10_03`; source key `official_benchmark_leaderboard:https://www.swe-marathon.org/`; snapshot type `official_benchmark_leaderboard`, row type `official_benchmark_data`.
- Source <https://www.swe-marathon.org/>; pinned methodology context <https://github.com/abundant-ai/swe-marathon/tree/7bce7b29e1f2413633eb5ed6eb10dc2efb036712>.
- Sampled `2026-10-03T00:00:00.000Z`; retrieved 2026-11-12; source-published field `2026-08-19T00:00:00.000Z` is distinct from evaluation dates, which are unknown.
- Provenance: Abundant AI, independent leaderboard, not self-reported; feed `swe_marathon_v1_1_official_site`; captured structured-source hash `f5bbce67f16d9afe635aeed15e8dcc569a51924eab669f98f94c5c68042f716c`; bundle hash `6336c4e9781372d1d1dd2be4c4ab5bdbb9e0c95340479bb582ad8979e29e2593`.
- Version `1.1`, task release `v1.1-official`, commit `7bce7b29e1f2413633eb5ed6eb10dc2efb036712`. Both compared variants use Codex/max on 20 tasks, eight trials/task (160 trials each). Exact harness versions and row-specific budgets/latency are unknown.
- `openai-gpt-6.1-sol` and `openai-gpt-6-astra` each passed 68/160 trials: `pass_at_1` / Trial Resolution Rate 42.5%, higher is better. Mean cost per costed trial: $7.899402 and $51.842274 respectively, all 160 trials costed for each. Mean tokens: 26.667551M and 29.383369M respectively. Sol had no public trajectory logs in the snapshot; Astra had 160. Both had zero errored trials.
- Subject IDs use `{model_id}__effort-max__benchmark-version-1-1__harness-codex__task-release-v1-1-official`; subject type `model_variant`. Rows are display-only and excluded from catalog capability fitting; no cross-harness ranking is inferred.
- Freshness gap: current homepage was reachable, but its digest `44e37d15db549a60a7022007f6fb71d78d0eef4c1a747b12c2cf000998d21e6d` differs from captured homepage hash `a320a7d2c803329cf4ff749bcd231cd5d5c82bd555ec7e4d9863e90a219d6560`. The pinned repository README was read, but no current score scrape was performed. Treat these as dated results, not verified current standings.
- Our relevance: Partial for demanding Implementation, not proof of our Systemic classification, model equivalence, or Sol/high performance. Equal aggregate resolution does not mean equal task-level behavior. Repeated vendor copies are not additional independent evidence.

### E5 — Official model identity and local Pi feasibility

- Current official pages retrieved 2026-11-12: <https://developers.openai.com/api/docs/models>, <https://developers.openai.com/api/docs/models/gpt-6.1-sol>, and corresponding Luna/Terra/Astra pages. These are capability/identity facts, not performance evidence.
- OpenAI API ID `gpt-6.1-sol`; supported efforts `low`, `medium`, `high`, `xhigh`, `max`; text/image input, text output; tool calling requires Responses. Official page lists standard input/output API rates of $2/$10 per million tokens, not observed task or subscription costs.
- Pi 1.5.2 read-only catalog discovery listed chat model `openai-codex/gpt-6.1-sol`, API `openai-codex-responses`, reasoning enabled, with `high` mapped to provider value `high`, text/image inputs, 500K context, and 128K max output. It was listed by `models.getAvailableOfType("chat")`; no request was made to prove quota or live execution.
- OpenAI API IDs, BenchmarkList model IDs, and Pi subscription provider IDs are distinct. The matrix uses the human model name; each consumer must still check its intended provider/interface. Read-only reconnaissance subagents are not thereby authorized or equipped to implement changes.
- Installed Pi skill/model/codemode docs were read. No runtime model settings, credentials, scheduler, or authentication were changed.

## Cell decisions and rationale

| Task family / complexity / responsibility | Before | Proposed | Approved | Actually applied | Evidence and rationale |
| --- | --- | --- | --- | --- | --- |
| Implementation / Investigative / Specialist | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | E1/E2; provisional resource/quality judgment for implementation with discovery and implied constraints |
| Implementation / Investigative / Outcome owner | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | E1/E2; same provisional pair, with full ownership and Pi transfer only partially measured |
| Implementation / Bounded / Specialist | Pending | Retain Pending | No mapping approved | Pending | Local-pattern work lacks a representative comparative acceptance check |
| Implementation / Bounded / Outcome owner | Pending | Retain Pending | No mapping approved | Pending | No evidence that responsibility alone warrants escalation or that a cheaper pair meets the bar |
| Implementation / Systemic / Specialist | Pending | Retain Pending | No mapping approved | Pending | Demanding benchmark performance does not establish cross-cutting parity or justify the resource tradeoff |
| Implementation / Systemic / Outcome owner | Pending | Retain Pending | No mapping approved | Pending | Broader dependency reconciliation and end-to-end gap closure remain insufficiently measured |

### Decision basis and reconsideration

- **Provisional judgment — both Investigative cells:** the human accepted publishing high as a practical initial resource/quality tradeoff, including the possibility that max yields better mergeable output. This does not imply a numerical budget, a proven acceptance rate, or a preference for high in every individual task. Pi transfer, total correction effort, and the high/max tradeoff remain unresolved. Reconsider in a human-directed review if high repeatedly misses sibling bug paths, implied compatibility, meaningful tests, or integration gaps; if representative max runs materially improve accepted outcomes with worthwhile total resources; or if model/provider availability changes. Consumers must still use the concrete approved pair rather than escalating on those observations themselves.
- **Insufficient evidence — Bounded cells:** the specific gap is comparative suitability for a specified local-pattern change at the acceptance bar, not merely imperfect benchmark coverage. Suggested candidate pairs are Luna/high, Terra/high, and Sol 6.1/medium on the same specified component or local regression fix with tests. Acceptance requires requested behavior, meaningful tests, preserved APIs/conventions, and no avoidable handoff gaps. Compare review/correction effort and resources as well as initial output. No local comparisons are authorized by this record.
- **Insufficient evidence — Systemic cells:** the specific gap is task-level evidence on cross-subsystem compatibility/parity and ownership closure, plus an accepted resource/quality tradeoff. Suggested candidate pairs are Sol 6.1/high, Sol 6.1/max, and Astra/max on a migration/refactor spanning interacting subsystems. Acceptance requires stated compatibility invariants, behavior-parity and regression tests, dependency reconciliation, and closure of verification gaps for owners. Higher aggregate scores alone cannot choose among them. The human owns whether to commission comparisons or approve a later reasoned judgment.

### Marginal benefit and contrary evidence

- Sol/high versus Sol/medium: E1 reports 2.2 percentage points more task resolution at displayed cost $0.65 versus $0.42. E2 reports 5.24 more weighted mergeability score points at $0.647 versus $0.492 (about 32% more). E2 is especially relevant to unstated edge cases, tests, scope, and integration. The expected benefit is fewer incomplete or unmergeable contributions; that transfer is a judgment, not observed Pi correction savings. These evaluations do not establish an absolute acceptable-outcome rate for the human's assignments.
- Sol/high versus Sol/xhigh: high has a better reported score and lower reported cost on both E1 and E2. This is an observation within those setups, not a universal dominance guarantee.
- Sol/high versus Sol/max: E1 favors high (75.2% versus 71.9% resolution), but E2 favors max (38.95% versus 34.82% mergeability score). On E2 max adds 4.13 score points at about 59% more reported cost and 85% more mean tokens. Latency and human rework savings are unknown. This is material contrary evidence: max is a credible quality-first alternative, not ruled out by DeepSWE. Different metrics, tasks, and setups are not averaged or used to cancel one another.
- Astra versus Sol: E2 shows Astra/max 3.82 score points above Sol/max at about 6.5 times the reported mean cost. E3 uses different efforts/harnesses and cannot establish equivalence. E4's equal max-effort aggregate resolution is dated evidence against automatic escalation, not proof of equal capability. No human-specified exchange rate justifies turning any of these comparisons into an automatic rule.
- The human approved high as provisional after the FrontierCode reconciliation. The rationale is an explicitly accepted resource/quality judgment, not a claim that high is optimal, that max's gains are worthless, or that Sol meets every assignment's acceptance bar without verification. The decision skill prescribes the approved pair without exporting benchmark reasoning or an optional escalation policy.
- No differentiated owner effort was approved: benchmarks do not isolate responsibility, and ownership alone supplies no measured reason to pay more.
- Suggested follow-up, not authorized execution: representative high/max comparisons for fixes with sibling paths, unstated input support, meaningful tests, and integration gaps. Compare acceptable outcomes, total retries/review/correction time, scope violations, and latency. Bounded candidates need separate suitability checks; Systemic work needs explicit compatibility/parity acceptance.

## Approval and publication

- Human approval was captured by the interactive `ask_user` choice **“Approve provisional Sol/high for both”** after the FrontierCode reconciliation. The option explicitly authorized applying Implementation / Investigative / Specialist and Implementation / Investigative / Outcome owner and saving the qualified rationale, with the other four Implementation cells Pending. A stable approval message ID/timestamp is unavailable; none is fabricated here.
- Changed files: `skills/model-selection/SKILL.md` (only the two approved model/effort cells and obsolete pending-status text), `README.md` (necessary mapping-status correction), `tests/model-selection.test.ts` (replace draft-only all-Pending expectation while retaining all nine rows and six-column shape coverage), and this new record.
- Definitions, closest-fit rules, feasibility boundaries, and the other 52 matrix cells remain unchanged. This review did not edit the maintenance workflow/reference files. Concurrent additions to that workflow, its record template, and documentation tests appeared during publication; they were re-read and preserved. Their explicit decision-basis/reconsideration guidance is reflected above without changing the approved pair. The decision skill has no link to this record/companion, benchmark scores, or maintenance methodology.
- Resulting source SHA-256 (entire `skills/model-selection/SKILL.md`): `e57a64015dbf8df75df5f3112fd58f8ff96f32541050fc479fe9b5439fa7387d`.
- Validation: initial `npm run validate` passed typecheck and all 966 tests across 80 files. A repeat run passed typecheck but timed out after 5000ms in `tests/skill-eval-runtime.test.ts`, “prepares a compact, stable baseline and captures changes after copying a variant” (965 passed, one failed). A focused rerun, `npm run test -- tests/model-selection.test.ts tests/skill-eval-runtime.test.ts`, passed all 17 tests. A final `npm run validate` passed typecheck and all 966 tests across 80 files. The intermittent timeout was not reproduced in the focused or final run; no unrelated test code or timeouts were changed. SQLite experimental warnings, safety-flag error output, and Supacode `/dev/tty` notification messages also appeared during passing full-suite runs. Structural checks do not validate assignment quality.
- Final scope inspection compared the edited files against the captured working-copy contents, not only Git HEAD: exactly two matrix cells changed within four decision-skill line updates (the matrix row and three obsolete status/usage lines), plus one README status line and the draft matrix expectation. The concurrent maintenance documentation test additions were preserved rather than attributed to this review. `git diff --check` passed; the resulting decision-skill digest remained as recorded above.
- No model was switched, no evaluated system run, no settings/authentication changed, and no commit/push/PR mutation performed. Pre-existing unrelated working-copy changes are preserved.
- Reload active Pi sessions with `/reload` to pick up the updated skill. Revisit the provisional mappings with representative evidence; the other Implementation cells and all non-Implementation families remain Pending.
