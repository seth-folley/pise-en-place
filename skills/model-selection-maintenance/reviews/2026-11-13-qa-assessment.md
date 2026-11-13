# QA assessment split and initial mappings

## Review identity and approved scope

- Review/publication date: 2026-11-13 UTC.
- Status: applied — approved taxonomy/mappings, necessary docs/examples/tests, this record, validation, and final scope inspection are complete.
- Trigger: human-requested reassessment separating UI workflow execution, screenshot-regression judgment, and complete QA ownership, followed by “Make the qa assessment updates. Then do what you need to make your suggestsions for visual verification”.
- Approved change: replace the combined QA and visual verification family with **QA assessment** and **Visual verification**; populate only the six QA assessment cells; leave all six new Visual verification cells Pending. The preceding proposal explicitly showed those family definitions, values, and classification wording.
- The earlier blanket combined-QA proposal was withdrawn after human feedback and was never approved/applied. This approval concerns the narrower split proposal, not an inference that Terra should own all QA.
- This is a separately proposed, human-approved taxonomy change. It does not waive the maintenance rule that classification inputs stay fixed during ordinary model-evidence reviews. No extra classification dimension or third ownership family is introduced.
- Matrix source: `skills/model-selection/SKILL.md`, relative to package root.
- Baseline whole-file SHA-256: `843f07130faf8b7a482e82db726e1d0a139e2ab4bd6f3eca51c046014613731a`.
- Old combined row: `| QA and visual verification | Pending | Pending | Pending | Pending | Pending | Pending |`.
- Approval-time recheck on November 13 matched that digest and all six Pending values. Source, README, and test working-copy contents were captured before edits. No intervening mapping reconciliation was needed.
- Git HEAD previously checked: `845743b4123ffe94f606be0bc9bd99c40849c758`. README/ROADMAP were already modified and the skills/tests were untracked; HEAD alone does not identify the reviewed source.
- No prior QA mapping review record exists. The [Research record](2026-11-13-research.md) retains the cross-family priority; its model approvals do not select QA choices. Other earlier records are unchanged.
- Exclusions: no Visual verification model mapping, new routing exception, runtime setting, evaluator script, comparison artifact, paid comparison, or benchmark execution is authorized by these QA updates.

## Classification contract

- **QA assessment:** verified behavior or a complete QA assessment, including UI execution, exploration, integrated functional/visual evidence, and coverage gaps.
- **Visual verification:** an appearance-focused assessment against references or visual requirements, including screenshot comparison, layout, typography, and visual regressions.
- Classify by primary deliverable. Integrated QA remains QA assessment even when visual comparison is supporting work. Separately delegated contributions are classified independently.
- Outcome owner remains a responsibility, not a task family or automatic effort premium. A visual-only auditor can own its complete appearance assessment; a QA owner can own an integrated outcome.
- Existing Implementation/Diagnosis/Review/Coordination boundaries, complexity definitions, closest-fit behavior, and feasibility rules remain unchanged except the approved family names/boundary clarification.
- Decision-skill examples now demonstrate QA assessment / Investigative / Outcome owner using the approved pair, and Visual verification / Bounded / Outcome owner remaining Pending. These are lookup examples, not benchmark or runtime-policy text.

## Work, acceptance, and priorities

The human's carried-forward priority is balanced quality and **total** effort, with accurate, appropriately complete results and disclosed coverage limits; ask only when a concrete tradeoff needs a decision. No budget, numerical false-pass tolerance, latency target, or universal exchange rate was supplied.

Representative QA assessment work:

- Bounded: execute a specified UI flow and check defined states/reference expectations.
- Investigative: explore interacting workflows, recover uncertain state, reconcile conflicting observations, and close verification gaps.
- Systemic: assess cross-workflow/platform behavioral parity and resolve cross-cutting coverage/evidence conflicts.

Acceptance requires actual execution; expected-versus-observed results; evidence tied to the correct state/environment; appropriately complete coverage; and explicit blocked/unverified cases. False passes, invented defects, unsupported confidence, and misleading coverage are failures. Screenshots can support an integrated assessment without proving functionality, temporal behavior, or complete coverage on their own.

Failure/rework consequences include shipped regressions, unnecessary defect investigations, repeated navigation, and human correction of unsupported assessments. No measured human-review/correction savings were found for the proposed pairs.

## Evidence and limitations

Evidence was retrieved on 2026-11-13; sampling dates below are separate. BenchmarkList site/equivalent configured MCP tools were unavailable, so its refreshed access documentation and bounded HTTP operations were used. Selected detail responses had `next_offset: null`; this was not an exhaustive catalog/history review. All relevance labels are our judgments.

### Q1 — Computer-use effort curve: Partial execution evidence

- Stable benchmark ID: `osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks`.
- Structured source: <https://benchmarklist.com/api/v1/benchmarks/osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks.json>.
- Exact snapshot: `osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks_openai_gpt_6_1_sol_2026_09_29`.
- Sampled `2026-09-29T00:00:00.000Z`; exact execution dates unknown.
- Source <https://openai.com/index/introducing-gpt-6-1-sol/>, source type `launch_blog_post`, source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`.
- Subject type `model_variant`; subjects follow `{model_id}__effort-{effort}__benchmark-release-v2026-08-08__dataset-offline-set__scoring-partial`.
- Configuration: `dataset: offline_set`, `scoring: partial`, `benchmark_release: v2026.08.08`, and each explicitly named reasoning effort.
- Exact row metric `partial`, label Partial reward, unit `%`. This is **not** binary completion, pass rate, defect-detection accuracy, or false-pass rate. Benchmark-level primary metric `binary` must not be substituted for these rows. Higher partial reward is interpreted as better from its definition; the catalog does not supply a normalized direction flag for this metric.
- Resource metric `cost_per_task`, USD/task, is reported benchmark usage—not observed Pi/subscription charges or total QA effort. Exact harness/model snapshots, observation/action tools, subset size, budgets/trials, uncertainty, latency, and human correction effort are unknown for this chart.
- Source notes say OpenAI ran evaluations in its research environment or API and results can differ from production ChatGPT. Comparisons of previously released models may reflect later model versions. Do not transplant settings from the different official-paper scaffold/release into this chart.
- The linked paper <https://arxiv.org/abs/2606.29537> describes long-horizon tasks, state inference, spatial precision, and skipped-verification failures. Those observations contextualize the activity; they do not establish that increased effort causes better QA judgment.

Same-source reported values:

| Model + effort | Partial reward | USD/task |
| --- | ---: | ---: |
| GPT-6.1 Sol / low | 59.0% | 0.42 |
| GPT-6.1 Sol / medium | 66.8% | 0.77 |
| GPT-6.1 Sol / high | 69.6% | 0.96 |
| GPT-6.1 Sol / xhigh | 69.4% | 1.05 |
| GPT-6.1 Sol / max | 71.4% | 1.27 |
| GPT-6 Astra / high | 70.0% | 6.91 |
| GPT-6 Astra / max | 73.5% | 9.44 |

These are rounded tooltip values. Sol/high's embedded chart datum is score 0.6956 and cost 0.9613. Medium→high is +2.8 reported points for about 25% higher reported cost; high→max is +1.8 points for about 32% higher cost. These differences are neither statistically established improvements nor measured QA/review savings. No cost-per-success computation is justified.

Supplied provenance:

```json
{
  "url": "https://openai.com/index/introducing-gpt-6-1-sol/",
  "feed_id": "openai_gpt_6_1_sol_launch",
  "publisher": "OpenAI",
  "source_hash": "deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5",
  "self_reported": true,
  "source_mirror": "imports/model-releases/openai-gpt-6-1-sol/source-page.html",
  "publisher_kind": "lab_self_report",
  "source_capture": "Rendered DOM of the launch page captured through the r.jina.ai reader on 2026-10-03; a direct fetch of openai.com returned a Cloudflare 403. Chart values come from the page's embedded Vega-Lite data.",
  "system_card_url": "https://deploymentsafety.openai.com/gpt-6-1-sol",
  "source_chart_title": "OSWorld 2.0, offline set",
  "source_chart_link_id": "osworld-2-0-offline-set"
}
```

The provenance describes a catalog capture through a reader service. This review did not use that service to bypass unavailable access: a direct launch-page check returned HTTP 403, so independent revalidation of its embedded chart was unavailable.

A separate earlier snapshot `osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks_openai_gpt_6_sol_luna_2026_09_22`, sampled `2026-09-22T00:00:00.000Z`, reports Luna/max 52.7% partial reward at $0.27/task. Its source key is `launch_blog_post:https://openai.com/index/introducing-gpt-6-sol-and-luna/`, source type `launch_blog_post`, OpenAI self-report, hash `c408c117cb10d0a735e33e54608e0c70823c9756178d1846c149172a44d6e964`, same offline release/scoring labels. It is not a matched defect-detection comparison; Astra costs also differ between the September 22 and 29 charts, so those boards are not merged.

Our relevance: Partial for UI execution/recovery in QA assessment; Proxy for full coverage, evidence reconciliation, visual-regression judgment, and complete outcome ownership. Specific false-pass/false-alarm rates and cross-platform QA adequacy remain Unmeasured.

### Q2 — Visual/grounding evidence does not validate QA ownership

- `chatbot_arena_vision`, <https://benchmarklist.com/api/v1/benchmarks/chatbot_arena_vision.json>, snapshot `chatbot_arena_vision_2026_11_10_9edbd410cba7`, sampled `2026-11-10T09:17:56.701Z`, source key `arena_worker:https://arena.ai/leaderboard/vision`, source type `arena_worker`; source <https://arena.ai/leaderboard/vision>.
- Source version names the overall leaderboard published 2026-11-09. Provenance object is empty; snapshot notes identify raw-byte hash `1a6079809bac7eaf0e4106ca2c748f13323089d80a614b82d1e540cf3777c998`.
- Primary metric `rating`, Arena rating, higher is better, unit unspecified. Sol's max-labelled subject `gpt-6.1-sol-max` reports 1292.5031687243338, bounds 1281.9778988427895–1303.028438605878, 3987 votes; Astra's `gpt-6-astra-max` reports 1283.3830653546952, bounds 1274.2075066714237–1292.5586240379664, 5517 votes.
- Both catalog subjects are type `model`, with empty configuration objects. Max is a display/subject label, not independently established API settings. Exact versions, tools, budgets, trial/task distribution, uncertainty definition, cost, latency, and correction effort are unknown.
- Our relevance is Proxy: image-response preference is not correct regression judgment or complete QA ownership. Overlapping intervals do not demonstrate equivalence; no lower-effort result is implied.
- `screenspot_pro` supplies Astra's 92.7% no-tools grounding claim in OpenAI's September 3 launch, sampled `2026-09-03T00:00:00.000Z`, source key `launch_blog_post:https://openai.com/index/gpt-6-astra/`, source type `launch_blog_post`, subject `openai-gpt-6-astra__tools-none`, type `model_variant`, configuration `tools: none`, row metric `no_tools_score`, unit `%`. Effort is undisclosed, selected as maximum at any effort. This is relevant grounding capability, not an Astra/high QA score or evidence of its premium's value over Sol.

### Q3 — Separating visual judgment exposed a coverage gap

Bounded catalog searches included visual regression/comparison, GUI testing/critique, screenshots, difference captioning, and verification. The inspected current OSWorld-Verified and AndroidWorld snapshots supplied no current-candidate comparison. Cookie-Bench's reviewed results score generated applications, not a controlled current-model evaluator comparison. VisualNeedle and DiffCap-Bench provide useful perception/false-claim evaluation concepts, but the reviewed results contain no current GPT-6 candidates. GUI critic action-ranking is not screenshot-regression assessment.

Terra's official visual/computer-use capability positioning and lower standard token rates make it a comparison candidate, not a demonstrated regression judge. Its resolved catalog ID `gpt-6.1-terra` currently supplies WebDev/design results, not comparable QA judgment evidence. Missing results do not prove poor performance. Visual verification remains Pending; its follow-up suggestions will be discussed separately rather than saving an unapproved visual review artifact or launching paid comparisons.

### Q4 — Identity and feasibility

Official model documentation checked on November 13 includes <https://developers.openai.com/api/docs/models/gpt-6.1-sol.md> and <https://developers.openai.com/api/docs/models/gpt-6.1-terra.md>. Sol API ID `gpt-6.1-sol` supports medium/high; tool calling requires Responses. Text/image input is supported; raw video input is not established. Recordings need a suitable tool/frame workflow, not an assumption of video understanding.

Pi 1.5.2's read-only catalog was rechecked at application: `openai-codex/gpt-6.1-sol`, API `openai-codex-responses`, text/image input, direct medium/high effort mappings. Actual quota/execution was not tested. An available model does not grant UI/device tools; consumers must check their actual interface and report incompatibility without silent substitution.

## Exact decisions

“Before” below refers to the six Pending cells in the old combined family. No QA model mapping had previously been published.

| New exact cell | Before | Proposed and approved | Actually applied | Decision basis |
| --- | --- | --- | --- | --- |
| QA assessment / Bounded / Specialist | Pending | GPT-6.1 Sol + medium | GPT-6.1 Sol + medium | Provisional judgment |
| QA assessment / Bounded / Outcome owner | Pending | GPT-6.1 Sol + medium | GPT-6.1 Sol + medium | Provisional judgment |
| QA assessment / Investigative / Specialist | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | Provisional judgment |
| QA assessment / Investigative / Outcome owner | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | Provisional judgment |
| QA assessment / Systemic / Specialist | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | Provisional judgment |
| QA assessment / Systemic / Outcome owner | Pending | GPT-6.1 Sol + high | GPT-6.1 Sol + high | Provisional judgment |

All six new Visual verification cells were approved only as **Pending**, not mapped to Terra, Sol, or another candidate.

### Rationale, alternatives, and uncertainty

- **Bounded, both responsibilities:** medium is a conditional fit for prescribed flows and explicit checks. Q1 supplies actual medium-effort execution evidence, not merely a price/Bounded-label argument. High has a measured partial-reward advantage in that broader benchmark, but its benefit on prescribed QA checks is unknown. Accuracy and completeness requirements are not reduced.
- **Investigative, both responsibilities:** high is a reasoned choice when state recovery, interacting paths, and conflicting observations matter. Q1's +2.8-point partial gain for +$0.19 reported cost supports considering that pair. Expected reduction in prematurely closed checks, rework, or missed defects remains a transfer judgment, not a measured QA result.
- **Systemic, both responsibilities:** high is the weakest conditional choice. Q1 leaves cross-platform parity, evidence reconciliation, and complete-assessment adequacy incompletely tested. Max scores higher but costs more in Q1; neither result establishes a false-pass benefit. The human accepted high without an automatic max/owner premium, not as equivalent to max or guaranteed sufficient.
- **Astra alternative:** its same-source high result is close in partial reward at much higher reported cost. That does not prove equal visual judgment or absence of a useful premium. Q2's grounding claim is contrary capability evidence but not an exact-effort QA comparison.
- **Luna/Terra alternatives:** lower reported or nominal cost alone does not establish the acceptance bar. Luna has execution capability evidence, but no matched full-assessment comparison. Terra may be preferable for the separately scoped visual component without being preferable for the integrated owner; that is why the family split and remaining Pending cells matter.
- **Responsibility:** no evaluation isolates Specialist versus Outcome owner; same pairs do not weaken owners' duty to close gaps. A fully specified small assessment does not become high effort merely because one agent owns it.
- Research-specific harness costs, production API prices, subscription availability, elapsed time, and human total effort are distinct. No measured QA cost/latency/retry/correction difference or cost per acceptable outcome was inferred.

Revisit through human-directed maintenance if there are repeated missed defects, false alarms, mismatched-state evidence, unsupported passes, or enough correction/navigation rework to erase the expected resource benefit. Provisional status does not authorize consumers to substitute or escalate pairs.

Suggested comparisons, not executed: Sol/medium versus high on prescribed flows; Sol/high versus max on interacting/cross-platform assessments; Terra/medium versus Sol/medium on bounded, matched screenshot judgments. Use known defects and unchanged/intentional-change controls; independently check actual execution, defect correctness, coverage and honest unverified states; measure human correction, time, and resources separately.

## Approval and publication

- Actual human approval: “Make the qa assessment updates. Then do what you need to make your suggestsions for visual verification”, following the explicit two-family table and boundary wording. The assistant confirmed scope before edits: apply the split and QA mappings, leave Visual verification Pending, and do not run paid comparisons without separate approval.
- No stable approval message ID or exact timestamp was provided; none is fabricated. The instruction to investigate visual suggestions is not a paid-comparison or visual-mapping approval.
- Changed files: `skills/model-selection/SKILL.md`, `README.md`, `tests/model-selection.test.ts`, and this new record. The structural test now expects ten families, the approved QA row, six Pending visual cells, and explicit standalone visual-owner versus integrated-QA examples.
- Resulting matrix whole-file SHA-256: `38f74484de77810b08710861dee7f0a2b927cb142f291a2fea92c303276d4603`.
- Validation: `npm run validate` passed typecheck and all 967 tests across 80 files. The passing suite emitted SQLite experimental warnings, safety-flag error output, and Supacode `/dev/tty` notification messages. An initial parallel orchestration batch timed out before returning all results; the explicit full rerun above passed. `git diff --check` passed. Exact comparison of each edited existing file with its captured working-copy contents plus approved replacements confirmed the scope; other mappings and unrelated working-copy additions were preserved. The decision skill remains self-contained and the resulting digest matches the value above. Structural tests do not validate model suitability or actual classification behavior.
- Earlier records, other family definitions/mappings, classification dimensions, lookup/feasibility policy, maintenance material, registration, runtime settings, authentication, and unrelated working-copy changes were not changed. No commit/push or PR mutation was performed.
- Reload active Pi sessions with `/reload`. The matrix now has ten families / sixty cells: twenty-four populated and thirty-six Pending, including all six Visual verification cells.
