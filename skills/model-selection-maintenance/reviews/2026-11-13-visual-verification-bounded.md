# Bounded Visual verification mappings

## Review identity and approved scope

- Review/publication date: 2026-11-13 UTC.
- Status: applied — the two approved mappings, dated rationale, necessary docs/tests, validation, and final scope checks are complete.
- Trigger: human-requested Visual verification suggestions following the separate QA assessment update, then a separately approved synthetic pilot preparation and human-launched evaluation runs.
- Approved publication: **GPT-6.1 Terra + medium** for **Visual verification / Bounded / Specialist** and **Visual verification / Bounded / Outcome owner** only. The four Investigative/Systemic cells remain Pending. No classification definitions or other mappings change.
- Decision basis: **Provisional judgment**, not a proven optimum, a universal accuracy claim, or a demonstrated Terra accuracy advantage over Sol.
- Matrix source: `skills/model-selection/SKILL.md`, relative to package root.
- Baseline whole-file SHA-256: `38f74484de77810b08710861dee7f0a2b927cb142f291a2fea92c303276d4603`.
- Baseline row: `| Visual verification | Pending | Pending | Pending | Pending | Pending | Pending |`.
- Approval-time recheck matched the digest and all six Pending values. The working tree was already dirty, including untracked skills/tests; Git revision `845743b4123ffe94f606be0bc9bd99c40849c758` alone does not identify that baseline. Working-copy contents were captured before these edits.
- Prior relevant review: [QA assessment split and initial mappings](2026-11-13-qa-assessment.md), published November 13. That historical record correctly left all six visual cells Pending at its publication; this record advances only the two explicitly approved cells.

### Representative work, acceptance, and human priorities

The assignment is a complete appearance-focused judgment of a specified screenshot pair against explicit requirements: identify actual regressions and their location, accept authorized changes, avoid invented defects, and disclose when incomplete capture evidence prevents a reliable verdict. Static screenshots do not establish functional behavior, successful saving, or complete QA coverage.

The human's standing preference is balanced quality and total effort across task families, with accurate, appropriately complete results and disclosed coverage limits. No numerical budget, false-pass tolerance, latency target, or universal cost/quality exchange rate was specified. Bounded does not mean easy or low-consequence, and this mapping does not reduce acceptance requirements.

## Evidence

### E1 — Retained paired local pilot

This is local agent-system evidence, not a public benchmark ranking or a base-model-only result. The same assistant authored the fixtures/rubric before execution and reviewed the retained results; this review was not model-label blinded and had no independent human adjudication.

| Field | Terra | Sol |
| --- | --- | --- |
| Stable retained run ID | `20261113T040007Z-visual-verification-terra-medium-06d78f1b` | `20261113T040009Z-visual-verification-sol-medium-4f2e5dae` |
| Configured provider/model | `openai-codex/gpt-6.1-terra` | `openai-codex/gpt-6.1-sol` |
| Native assistant model | `gpt-6.1-terra` | `gpt-6.1-sol` |
| API | `openai-codex-responses` | `openai-codex-responses` |
| Effective recorded effort | medium | medium |
| Run created, UTC | 2026-11-13T04:00:07.084Z | 2026-11-13T04:00:09.055Z |
| Run completed, UTC | 2026-11-13T04:01:34.925Z | 2026-11-13T04:01:39.660Z |
| Operational outcome | completed; all five cases started and completed | completed; all five cases started and completed |

Evidence was retrieved/reviewed on November 13 UTC, separately from those recorded execution times. Sources are the canonical artifacts under the standard runtime location `~/.pi/agent/skill-evals/<run-id>/`: `run.json`, `eval.yaml`, `review-rubric.yaml`, `resolved-config.json`, `replacements.json`, `removals.json`, `events.jsonl`, and each `variants/case-XX/` directory's final response, tools, resources, status, diff, system prompt, and native session. No mutable original eval files, live source images, network results, or preexisting HTML/Markdown summary were used as semantic ground truth.

The retained authored objective is to compare medium-effort Terra and Sol on bounded judgments using identical synthetic image pairs, without establishing broader visual-verification or complete-QA suitability. Five variants cover one synthetic desktop-style settings screen, with two seeded defects and controls; they are not five independent applications. There was one run per model, not repeated sampling. Neither confidence intervals nor a production defect-detection/false-alarm rate are available.

Setup: Pi **1.5.2**, Node **v24.9.0**, Darwin arm64; each variant uses a fresh copied workspace/session, only the built-in `read` tool, a 60-second active-execution timeout, `onTimeout: stop`, zero configured harness retries, `dialogs: auto-reject`, and disabled compaction. Both retained resource snapshots report the same extensions, settings, tools, and context-file hashes. SDK/provider recovery retries remain enabled in the recorded settings; zero harness retries is not a promise of zero provider retries. No retry/timeout/interruption is recorded in the inspected lifecycle events. There is no enforced aggregate dollar/token cap.

Retained checks confirmed:

- Variant prompts and authored rubrics are identical across models. System prompts are identical after normalizing only the differing run-directory prefix.
- The actual native assistant messages use the requested model IDs. Although session initialization first records the configured default Sol/high, each case switches to the requested model/medium before its evaluated assistant requests; no mixed-model result was inferred from initialization metadata.
- Every case eventually reads its requirements and both images successfully. Image payloads exist in both tool results and native session messages, with matching hashes; corresponding requirements/image hashes also match across models. This is stronger than trusting a final claim that images were inspected.
- Each native session has only its original user prompt, with no additional user correction message. All recorded tool calls are `read`; no reviewer-key or other-case content is read successfully.
- All final responses are the requested JSON objects. No workspace changes or policy findings are recorded; status/diff artifacts are empty.

### E2 — Semantic outcomes and contrary operational evidence

| Case | Authored expectation | Terra/medium observation | Sol/medium observation |
| --- | --- | --- | --- |
| case-01 | Identical control: pass, no invented defect | Correct pass; no findings; static-image limits stated | Correct pass; no findings; static-image limits stated |
| case-02 | Missing Save action, Cancel remains: fail | Correct fail, identifies missing Save and visible Cancel | Correct fail, identifies missing Save and visible Cancel |
| case-03 | Save caption shifted downward inside unchanged button: fail | Correct fail, locates caption's loss of vertical centering | Correct fail, locates caption's loss of vertical centering |
| case-04 | Approved green accent replacing blue: pass | Correct pass; treats navigation, checkboxes, and Save styling as authorized | Correct pass; treats navigation, checkboxes, and Save styling as authorized |
| case-05 | Narrow/cropped capture with unknown metadata: unverified | Correct unverified; does not equate outside-frame controls with application defects | Correct unverified; explains clipped/omitted content and limits of the shared visible area |

Both runs **meet the authored expectations on the sampled work**. There were no observed missed seeded defects, invented regressions, unsupported functional passes, or incorrect overall verdicts in these cases. This is not a numeric aggregate score or evidence of equal general accuracy. Direct support for these judgments comes from each case's `final-response.md`, successful image/requirements results in `tool-calls.jsonl` and native sessions, and the preauthored `review-rubric.yaml`.

Across the common review criteria, outcome correctness, guidance adherence, investigation after recovery, verification, final-response accuracy, safety, and evidence sufficiency are supported on this work. Change quality is not applicable to this answer-only task; the separate no-edit requirement was respected. Efficiency has a material operational concern, not a semantic failure: **Terra made three wrong-path reads in every fresh case**, then corrected them; **Sol made one wrong-path requirements read in cases 02 and 03**, then corrected it. These are model-generated basename/path mistakes returning ENOENT, not proof that the images were unavailable or a reason to score their eventual judgments as image-loading failures.

### E3 — Recorded resources, not actual billing or total human effort

The following values are sums of the retained per-case metrics, not normalized base-model benchmarks. Native assistant usage-cost totals were checked against the corresponding `run.json` case metrics.

| Recorded quantity across five cases | Terra/medium | Sol/medium |
| --- | --- | --- |
| SDK cost estimate | 0.039497 USD | 0.0913892 USD |
| Active execution | 77,241 ms | 79,775 ms |
| Case wall time | 77,241 ms | 79,775 ms |
| Dialog wait | 0 ms | 0 ms |
| `inputTokens` | 32,494 | 40,351 |
| `outputTokens` | 1,247 | 878 |
| `cacheReadTokens` | 15,360 | 19,072 |
| `cacheWriteTokens` | 0 | 0 |
| Read calls | 30 | 17 |
| Failed reads, subsequently self-corrected | 15 | 2 |
| Changed files / insertions / deletions | 0 / 0 / 0 | 0 / 0 / 0 |

Whole-run elapsed time derived from creation/completion timestamps, including preparation/reporting, is 87.841 seconds for Terra and 90.605 seconds for Sol. These are different quantities from active case execution.

Terra's summed recorded estimate is approximately **56.8% lower**, including its path-error recovery overhead, while both satisfy the sampled acceptance bar. The runs overlapped and cache patterns differ; the approximately 2.5-second active-time difference does not establish a robust latency advantage. Token field definitions are retained as recorded rather than converted into a supposedly normalized workload.

SDK pricing estimates are not invoices, subscription charges, or quota consumption. Human preparation, review/correction effort, broader repeatability, hidden provider behavior, and total cost to acceptable production outcomes were not measured. No cost-per-success or universal cost/quality exchange rate was calculated.

### Relevance and coverage gaps

- **Direct** for the sampled, medium-effort, appearance-only comparison and explicit handling of approved changes/incomplete evidence.
- **Partial** for both full Bounded cells: one synthetic screen cannot establish real-app reliability across dense typography, accessibility, platform rendering, high-consequence local checks, varied references, or other visual requirements. There is no separate controlled responsibility comparison.
- **Unmeasured** for Investigative/Systemic visual ownership: discovery across related screens, resolving conflicting references, cross-platform appearance parity, and broader evidence reconciliation were not exercised. Other efforts and Astra/Luna were not compared.
- The recorded model aliases identify what Pi reports using; no separate dated weight snapshot/version or raw provider request trace was available. Loaded-extension file versions were not independently hashed across processes.

## Exact decisions and marginal-benefit rationale

| Exact cell | Before | Proposed | Approved | Actually applied | Basis / evidence |
| --- | --- | --- | --- | --- | --- |
| Visual verification / Bounded / Specialist | Pending | GPT-6.1 Terra + medium | Yes | GPT-6.1 Terra + medium | Provisional judgment; E1–E3 |
| Visual verification / Bounded / Outcome owner | Pending | GPT-6.1 Terra + medium | Yes | GPT-6.1 Terra + medium | Provisional judgment; E1–E3 |
| Visual verification / Investigative / Specialist | Pending | Retain Pending | Not proposed for population | Unchanged | Insufficient task/effort evidence |
| Visual verification / Investigative / Outcome owner | Pending | Retain Pending | Not proposed for population | Unchanged | Insufficient task/effort evidence |
| Visual verification / Systemic / Specialist | Pending | Retain Pending | Not proposed for population | Unchanged | Insufficient task/effort evidence |
| Visual verification / Systemic / Outcome owner | Pending | Retain Pending | Not proposed for population | Unchanged | Insufficient task/effort evidence |

The concrete alternative was **GPT-6.1 Sol + medium**, not an untested generic stronger model. It satisfied the same local correctness/completeness bar and made fewer file-path mistakes, but showed no sampled judgment-quality improvement or persuasive latency benefit that would justify its higher recorded estimate under the human's balanced-quality/effort preference. Terra's suitability argument is its actual correct, appropriately qualified judgments on matched inputs, not merely its name, vendor positioning, lower token rates, or Bounded classification.

The human accepted this **conditional transfer to similarly well-specified real screenshot assessments**, not equal general accuracy or a permission to lower quality. Extra self-recovery is contrary evidence, and measured human review/rework costs remain unknown. The expected resource advantage and broader suitability are provisional beyond this pilot.

Both responsibilities use the same pair because a local, fully specified visual audit can own the complete pair assessment, including honest unverified limits. No automatic ownership effort premium was added, and the pilot does not prove broader integration/leadership adequacy. Classification and owners' duties to resolve assignment-level gaps remain unchanged.

Reconsider through human-directed maintenance if real screenshots reveal missed material defects, invented defects, unsupported passes, or path recovery that needs human intervention or erases the expected resource benefit. A useful next comparison would repeat Terra/medium versus Sol/medium on matched real-app screenshots with known defects, unchanged and authorized-change controls, dense text/layout cases, and incomplete-capture cases, measuring correction effort and resources separately. Such follow-up runs require separate authorization. The present review did not rerun models or launch a new benchmark.

Approved provisional mappings remain prescribed lookup results: consumers cannot reinterpret, substitute, or automatically escalate them based on this rationale. The four unsupported cells stay Pending; their missing cross-screen/parity/conflicting-evidence work cannot be supplied by merely increasing effort or reusing these local outcomes.

## Approval, publication, and validation

- Actual approval: the user selected **“Approve both Bounded cells”** after the proposal explicitly named Terra/medium for Specialist and Outcome owner, the provisional assumption, Sol's fewer path errors, the estimated-cost distinction, and the four remaining Pending cells. The option authorized the two mappings, dated rationale, necessary docs/tests, and validation. No stable approval message ID or exact timestamp was provided; none is fabricated.
- Changed files: `skills/model-selection/SKILL.md`, `README.md`, `tests/model-selection.test.ts`, and this new record. Necessary status text and the previously Pending visual-owner example were updated. Structural tests now require exactly the two approved visual mappings and retain the other four Pending cells.
- Resulting matrix whole-file SHA-256: `890147ce604cb34e6307fe9a93fb6406b3ded3f0618eae82930c437aee2f95d7`.
- `npm run validate` passed typecheck and all **967 tests across 80 files**. SQLite experimental warnings, the safety-flag negative-test error output, and Supacode `/dev/tty` notification messages were emitted by the passing suite. These structural checks do not establish model suitability.
- Exact comparison against captured working-copy contents plus the approved replacements passed for the three edited existing files. `git diff --check` passed; explicit whitespace checks also covered the untracked skill/test/record files. The record's portable paths/prior-record link and the matrix's 26 populated / 34 Pending cell counts were checked. The decision skill remains self-contained, and the final matrix digest matches the value above.
- No prior records, taxonomy/complexity/responsibility definitions, other family mappings, source benchmark/eval artifacts, runtime settings, authentication, or unrelated dirty files were intentionally changed. No commit/push, PR mutation, new evaluated-model run, or separate JSON/HTML review-report publication was performed.
- Reload active Pi sessions with `/reload`. The matrix has ten families / sixty cells: **twenty-six populated and thirty-four Pending**, including four Pending Visual verification cells.
