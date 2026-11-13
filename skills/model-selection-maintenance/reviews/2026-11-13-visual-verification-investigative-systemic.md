# Investigative and Systemic Visual verification mappings

## Review identity and approved scope

- Review/publication date: 2026-11-13 UTC.
- Status: applied — the four approved mappings, necessary docs/tests, dated rationale, validation, and final scope checks are complete.
- Trigger: human request to “wrap up the pending visual choices”, followed by explicit approval of all four proposed cells.
- Approved pair: **GPT-6.1 Sol + high** for Visual verification / Investigative / Specialist, Investigative / Outcome owner, Systemic / Specialist, and Systemic / Outcome owner.
- Decision basis: **Provisional judgment** for all four; Systemic has the weakest transfer argument. No higher-complexity visual comparison was run, and superiority over Terra/high is not established.
- Matrix source: `skills/model-selection/SKILL.md`.
- Baseline whole-file SHA-256: `890147ce604cb34e6307fe9a93fb6406b3ded3f0618eae82930c437aee2f95d7`.
- Baseline row: `| Visual verification | GPT-6.1 Terra + medium | GPT-6.1 Terra + medium | Pending | Pending | Pending | Pending |`.
- Approval-time source recheck matched the baseline digest and row. The working tree was already dirty, including untracked skills/tests; revision `845743b4123ffe94f606be0bc9bd99c40849c758` is not a complete baseline identity. The three edited existing files were captured before changes.
- Prior record: [Bounded Visual verification mappings](2026-11-13-visual-verification-bounded.md), reviewed and applied earlier November 13. Its two Terra/medium mappings remain unchanged. That record's four Pending cells describe its historical publication state.

### Representative assignments and acceptance bar

**Investigative:** assess appearance across related screenshots when reference applicability, capture state, or allowed differences require discovery and judgment. Reconcile conflicting visual observations without inventing product intent. The deliverable is an appearance assessment, not an explanation of an underlying code failure.

**Systemic:** assess appearance parity across platforms, themes, and breakpoints while reconciling shared design-system invariants, legitimate platform exceptions, conflicting references, and coverage gaps. This remains appearance-focused; integrated behavioral QA belongs to the separate QA assessment family.

Acceptance requires correct, localized findings, recognition of authorized differences, sufficient scope coverage, and explicit unresolved evidence. Neither confident prose nor static screenshots establish functional correctness. Ownership does not reduce the duty to close assignment-level gaps, and does not automatically increase effort.

The human's standing preference is balanced quality and total effort, with accurate, appropriately complete outcomes and disclosed coverage limits. No numerical budget, latency target, false-pass tolerance, or universal cost/quality exchange rate was specified.

## Evidence and provenance

All public sources below were retrieved on **2026-11-13**, separately from their sampling dates. BenchmarkList MCP was unavailable; the documented bounded HTTP fallback was used after rechecking its agent-access documentation. No browser, new connection, credential change, paid comparison, or new benchmark execution was used. Discovery was targeted, not a comprehensive catalog audit.

### E1 — Existing matched local medium-effort pilot

The [Bounded record](2026-11-13-visual-verification-bounded.md) retains the exact run IDs, dates, evidence checks, rubric outcomes, and resources. Both Terra/medium and Sol/medium met the five authored screenshot-case expectations on one synthetic screen. Actual native image payloads and effective model/effort were checked. Sol had **2** self-corrected wrong-path reads versus Terra's **15**; neither required an additional user correction message. Terra's SDK estimate was **0.039497 USD** versus Sol's **0.0913892 USD**, about 56.8% lower. These are not actual subscription charges or measured human total effort.

**Relevance:** Direct for the sampled local judgments; Partial for basic perception/uncertainty handling within these larger jobs. It provides no high-effort comparison, production defect rate, cross-platform assessment, or controlled ownership comparison. It does not show that more reasoning improves perception. The review was assistant-authored and not model-label blinded.

### E2 — CAIS broad visual reasoning, source-labelled high

- Benchmark ID: `cais_vision_capabilities_index`; primary metric `score`, higher is better, unit not supplied. This is a composite of EnigmaEval, IntPhys2, ERQA, MindCube, ART, and SpatialViz, not screenshot-regression accuracy.
- Snapshot: `cais_vision_capabilities_index_2026_10_29`; sampled **2026-10-29T00:00:00.000Z**; source key `default`.
- Source: <https://dashboard.safe.ai/>; structured resource: <https://benchmarklist.com/api/v1/benchmarks/cais_vision_capabilities_index.json>.
- Source version: `CAIS AI Dashboard public Next.js chunk 29ccf253cd5b6ad5`. `source_type` is null; provenance identifies the publisher as Center for AI Safety, `publisher_kind: independent_leaderboard`, `self_reported: false`, feed `cais_dashboard_chunk`.
- Source hash: `616a3da869a02fde14e88a874a5f524293b7afdb1c28baa42337ea4c56066048`.
- Sol row: catalog model `openai-gpt-6.1-sol`, source model ID **`gpt-6.1-sol-high`**, reported index **68.0**. Source subject type is `model`; `configuration` and `metadata` are empty. The high label is evidence of the source's identity convention, not independent verification of its API reasoning settings or budget.
- Contrary capability evidence: source-labelled `gpt-6-astra-high` reports **71.5**. Do not turn these composite values into visual-QA success rates or a guaranteed benefit from Astra.
- The complete returned snapshot had no further page (`next_offset: null`). Exact harness, tool use, component budgets, uncertainty, latency, and correction effort were not supplied in the reviewed rows.

**Relevance:** Partial for broad visual/spatial reasoning; Proxy for completing either larger appearance audit. This supplies positive Sol capability evidence, not a matched Terra/high comparison or proof of reference-reconciliation adequacy.

### E3 — Exact-effort long-horizon agent tradeoff, not visual-defect scoring

- Benchmark ID: `osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks`.
- Snapshot: `osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks_openai_gpt_6_1_sol_2026_09_29`.
- Sampled **2026-09-29T00:00:00.000Z**; source key `launch_blog_post:https://openai.com/index/introducing-gpt-6-1-sol/`; source type `launch_blog_post`.
- Source URL: <https://openai.com/index/introducing-gpt-6-1-sol/>; structured resource: <https://benchmarklist.com/api/v1/benchmarks/osworld2_0_benchmarking_computer_use_agents_on_long_horizon_real_world_tasks.json>.
- Source version: `Introducing GPT-6.1 Sol: OSWorld 2.0, offline set chart, 2026-09-29`. Provenance: OpenAI, feed `openai_gpt_6_1_sol_launch`, lab self-report, hash `deac3709168448502995a9c9b97cf1aab405fced39c50a04ede305dbc74755e5`.
- Dataset: offline set, benchmark release **v2026.08.08**, scoring **partial**. Rows are `model_variant` subjects with explicit reasoning efforts. Metrics are partial reward in percent and reported cost per task in USD; greater partial credit is desirable, but the registry's benchmark-level direction fields are null. This is not binary completion, defect-detection accuracy, or a false-pass measure.

| Same-source pair | Partial reward | Reported USD/task |
| --- | --- | --- |
| GPT-6.1 Sol / medium | 66.8% | 0.77 |
| GPT-6.1 Sol / high | 69.6% | 0.96 |
| GPT-6.1 Sol / xhigh | 69.4% | 1.05 |
| GPT-6.1 Sol / max | 71.4% | 1.27 |
| GPT-6 Astra / high | 70.0% | 6.91 |
| GPT-6 Astra / max | 73.5% | 9.44 |

Medium→high is +2.8 percentage points of partial reward for about 25% more reported cost. High→max is +1.8 points for about 32% more. No uncertainty is supplied; small differences do not establish statistical significance or monotonic effort benefits. These costs belong to that source's agent setup, not the local pilot, production visual-audit costs, or subscription billing.

The source reports research-environment/API results and warns production behavior can differ; previously launched comparison models may reflect later versions. Exact agent implementation, budgets, latency, and human correction costs are unknown. BenchmarkList records its original source capture via a reader after a direct Cloudflare 403; this review used the structured catalog rather than attempting to bypass that access restriction. Complete detail pagination reported `next_offset: null`.

**Relevance:** Proxy for multi-step evidence collection and long-horizon tool work within visual audits. It supports considering an effort premium, but does not measure the actual higher-complexity visual assignments or compare current Terra/high.

### E4 — Official guidance, compatibility, and contrary guidance

Rechecked official sources:

- <https://developers.openai.com/api/docs/models/gpt-6.1-sol.md>
- <https://developers.openai.com/api/docs/models/gpt-6.1-terra.md>
- <https://developers.openai.com/api/docs/guides/model-selection.md>
- <https://developers.openai.com/api/docs/guides/reasoning.md>

Both model pages document image input and high reasoning; tool calling requires Responses. The workflow guide recommends matched-input/effort comparisons, and its complex-work positioning is qualitative guidance, not measured visual-QA evidence. It specifically suggests **Sol/xhigh for connected visual systems and conflicting evidence**, which is contrary to choosing high without a direct comparison. The reasoning guide separately says to use xhigh when evaluations show a benefit worth the extra latency/cost. Neither document establishes the marginal benefit for these audit cells.

Standard API text rates are Sol input/output **2/10 USD per million tokens** versus Terra **1/5**. Those are rates, not predicted task costs; higher reasoning consumption, caching, image handling, retries, and correction effort can change the total. The local medium pilot's savings cannot simply be carried over to high.

Pi 1.5.2's current read-only chat catalog confirmed `openai-codex/gpt-6.1-sol`, API `openai-codex-responses`, text/image input, and direct `high` mapping. Terra and Astra also support high in that catalog. No new live higher-effort request or quota probe was made. Provider/API identities are distinct from BenchmarkList IDs and source labels.

### Coverage exclusions

Targeted multi-image/visual-reasoning/consistency searches and the current MuirBench, MMSI-Bench, and ReMMD detail resources did not resolve a current-candidate comparison for these jobs. Terra's current profile `gpt-6.1-terra` contains WebDev/design-generation results under a Max-labelled identity, not controlled visual-regression judgment; missing results do not show poor performance. MMMU-Pro's reviewed Sol result is explicitly **max**, so it was not treated as high-effort evidence. Aggregate generation/preference results and previously approved QA mappings are not evidence that Sol/high wins these appearance-only cells.

## Exact decisions and conditional marginal value

| Exact cell | Before | Proposed | Approved | Actually applied | Basis |
| --- | --- | --- | --- | --- | --- |
| Visual verification / Investigative / Specialist | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |
| Visual verification / Investigative / Outcome owner | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment |
| Visual verification / Systemic / Specialist | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment; weakest transfer |
| Visual verification / Systemic / Outcome owner | Pending | GPT-6.1 Sol + high | Yes | GPT-6.1 Sol + high | Provisional judgment; weakest transfer |

**Investigative:** the expected improvement over a local medium-effort approach is better reference applicability, contradiction tracking, and completeness across related views, not sharper pixel perception. E1 supplies actual local visual competence and lower observed recovery overhead for Sol; E2 supplies broader visual capability evidence; E3 supplies an exact-effort, adjacent-work benefit. Together they support a conditional choice rather than prove suitability. The target-specific quality, latency, total cost, and correction-effort premium remain unmeasured.

**Systemic:** the additional demand is reconciling global appearance rules and platform exceptions while maintaining coverage. No reviewed benchmark demonstrates that complete responsibility. The accepted judgment transfers the preceding capabilities to this broader work, while avoiding an automatic max or ownership premium. This is not a finding that high equals max, or that one synthetic screen predicts cross-platform parity assessment.

**Alternatives:** Terra/high remains a credible lower-rate challenger; its absence from comparable high-effort results is not proof of inferiority. Sol is favored conditionally for the positive capability evidence and observed local tool handling, not solely because it has more catalog coverage. Sol/medium might be sufficient, but no higher-complexity visual comparison resolves that question; E3's measured adjacent-work gain supports accepting additional reasoning for the stated reconciliation work. Sol/xhigh/max and Astra/high have contrary capability/positioning evidence, but no demonstrated field-specific improvement that justifies their resource premium under the human's balanced preference. E3 must not be laundered into a visual defect-rate comparison.

The human accepted these transfer assumptions and the expected resource premium explicitly through approval of the disclosed provisional proposal. Both roles use the same pair relative to their actual assigned outcome; no generic owner surcharge, taxonomy change, reduced quality bar, or automatic model substitution was introduced.

Reconsider through human-directed maintenance if Sol/high misses material defects, invents regressions, closes unsupported passes, or fails to reconcile references/coverage. A useful matched follow-up is **Terra/high versus Sol/high** on related-screen reference-discovery cases and multi-platform/theme/breakpoint audits with known defects, authorized changes, conflicting references, and explicit coverage expectations. Measure human correction, timing, usage, and outcome completeness separately. If a stronger effort is proposed, compare **Sol/high versus max** on the actual failure modes rather than escalating by title. No follow-up execution or new evaluation artifacts were authorized by this publication approval.

## Approval and publication

- Actual approval: user selected **“Approve all four: Sol + high”** after the proposal named all four cells, left Bounded unchanged, disclosed the proxy/transfer gaps and the lack of a Terra/high comparison, and authorized necessary docs/tests, rationale, and validation. No stable approval message ID or exact timestamp was provided; none is fabricated.
- Changed files: `skills/model-selection/SKILL.md`, `README.md`, `tests/model-selection.test.ts`, and this new record. Only the four Pending model/effort cells and necessary status/documentation/test expectations changed. Bounded examples and both Terra/medium mappings remain intact.
- Resulting matrix whole-file SHA-256: `1bb50f615386ba55365bda2a359ea9f973eac863eae6fe6f7a56c285b8080502`.
- `npm run validate` passed typecheck and all **967 tests across 80 files**. The passing suite emitted SQLite experimental warnings, the safety-flag negative-test error output, and Supacode `/dev/tty` notification messages. Structural tests do not establish model suitability.
- Exact comparison of the three edited existing files against captured working-copy contents plus the approved replacements passed. `git diff --check` passed; explicit whitespace checks also covered the untracked skill/test/record files. Portable record paths and the prior-record link were checked. The complete visual row, 30 populated / 30 Pending matrix counts, and resulting source digest were verified. The decision skill remains self-contained.
- Earlier records, family/complexity/responsibility definitions, other family mappings, runtime model settings, authentication, and unrelated dirty work are outside the approved changes. No commit/push, PR mutation, or new evaluated-model execution is part of this update.
- Reload with `/reload`. Visual verification is now fully populated: Terra/medium for Bounded and Sol/high for Investigative/Systemic, both responsibilities. Across ten families / sixty cells, thirty cells are populated and thirty remain Pending.
