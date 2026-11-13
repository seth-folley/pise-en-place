# Dated review record format

Back to the [maintenance workflow](../SKILL.md).

Keep review evidence in this companion, not in the decision skill. Write a record only after the human approves saving the review or applying its proposed changes. Use `reviews/YYYY-MM-DD-<topic>.md` relative to this companion directory; create the directory when first needed and use a unique filename rather than replacing an earlier record.

This is a Markdown record, not a runtime ledger or executable configuration. The structure below is a template, not evidence that a review has happened. Omit irrelevant sections, keep unknowns explicit, and add enough source detail to reconstruct the comparison. Do not save credentials, full chat transcripts, or unrelated user data.

## Review identity and scope

- Review date and status: applied, no-change, inconclusive, or partial.
- Trigger: scheduled-by-human review, new release, initial mapping, or other stated request.
- Task families/cells and models reviewed; important exclusions.
- Candidate pairs identified from assignment needs before leaderboard coverage: incumbent and credible challengers, with compared/excluded/infeasible/unmeasured dispositions and reasons. Missing rows are not model failures.
- Representative assignments, acceptance bar, failure/rework consequences, and human-stated resource constraints or priorities. Mark unresolved preferences explicitly; do not invent thresholds.
- Matrix source path relative to the package and baseline content digest; Git revision when useful, with dirty-state qualification.
- Prior relevant record and date through which evidence was reviewed, if known. Otherwise state none/unknown.

## Evidence

Give each result a local evidence label such as E1 so cell rationales can cite it without duplicating the details. Retain:

| Field | What to record |
| --- | --- |
| Identity | Stable benchmark ID, model ID, evaluated name/version, `subject_type`; source-board identity or `source_key` when supplied |
| Measurement | Exact metric name, definition, primary-metric status, unit, `higher_is_better`, value, and any reported uncertainty |
| Setup | Task version/subset, reasoning effort, agent/harness, tools, budgets/trials, and evaluator details when known |
| Dates | Source `sampled_at` and separate retrieval timestamp/date; preserve supplied precision and time zone |
| Provenance | `source_url`, `source_type`, returned provenance fields, structured resource URL, and original methodology URL when available |
| Relevance | Exact matrix cells supported; Direct, Partial, Proxy, or Unmeasured with a short explanation |
| Limitations | Missing fields, identity ambiguity, setup differences, stale/incomplete results, contradictions, and transfer assumptions |

For official capability/release claims or local observations without benchmark scores, record the appropriate source/version, dates, observed configuration, and limitations instead of fabricating benchmark fields. Provider/API model identity must be distinguished from catalog IDs. A bounded verbatim result excerpt may accompany the interpretation to preserve material provenance fields; do not copy an entire catalog.

For decision-critical editorial guidance, retain the selected task/priority, exact recommended pair, and a short supporting excerpt with its page/section and retrieval date. Identify the relevant published asset/version or durable snapshot reference when available, including client-side recommendation data when the page's Markdown omits it. Separate tested identities/efforts from current-model substitutions, editorial settings, and category fallbacks. A hash can identify retrieved content but cannot reconstruct it; retain the decision-critical text in the approved record, and disclose missing source versions or rationale. Creating a separate source archive requires authorization.

## Cell decisions and rationale

| Task family / complexity / responsibility | Before | Proposed | Approved | Actually applied | Evidence labels and rationale |
| --- | --- | --- | --- | --- | --- |
| Exact key | Pair or Pending | Pair or retain | Yes/no/deferred | Pair, unchanged, or not applied | Evidence labels, decision basis, and rationale |

For each proposed pair (or explicit group of cells), retain the alternative considered, expected outcome-quality difference, cost/latency/correction-effort differences, and why the marginal benefit is worthwhile or unresolved. Distinguish measured task resources from estimates, API prices, and unknowns. Record suitability evidence for less expensive choices as well as the benefit claimed for more expensive choices; neither price nor frontier status is sufficient.

Record the decision basis for each cell or explicit group, using the maintenance workflow's definitions:

- **Supported recommendation:** supporting evidence, alternatives, and remaining limitations.
- **Provisional judgment:** the conditional rationale, assumptions or preferences explicitly accepted by the human, any still unresolved, and evidence or observed failures that would warrant reconsideration.
- **Insufficient evidence:** the specific missing evidence or human decision blocking a defensible proposal. For suggested comparisons, name candidate pairs, representative assignments, and acceptance criteria.

These labels describe the rationale, not approval or publication status. Keep them and the reconsideration criteria here, not in the decision matrix. An approved provisional pair is still a prescribed lookup result; consumers cannot reinterpret it or automatically escalate.

Include material contrary evidence and why retained mappings remain appropriate. For unsupported initial mappings, explain why they remain Pending; imperfect benchmark coverage alone is not sufficient reason. Do not use a no-change label when access failures prevented a meaningful assessment.

## Prioritized follow-up

Keep a short ranked list of the unresolved assumptions most likely to change a decision; explicitly state when none remain in scope. Carry forward relevant prior-record items with a disposition: still open, addressed, superseded, or outside this review's scope, and a reason. Do not rewrite historical records or imply excluded cells were revalidated.

| Priority / affected cells | Unresolved assumption and why it matters | Decision-changing comparison and acceptance checks | Human-directed review trigger/checkpoint | Follow-up owner / status |
| --- | --- | --- | --- | --- |
| Ranked item and exact keys | What could invalidate the current choice | Candidate pairs, representative inputs, expected outcomes, and independent checks | Observed failure, relevant release/evidence, or proposed human review | Accepted owner or unassigned; suggested/authorized/completed as actually known |

Include material challengers raised by contrary evidence, or explain why they are excluded; do not skip a relevant intermediate effort without explanation. A proposed checkpoint is not an agreed schedule. Naming an owner is not assigning work, approval to evaluate, or permission to change routing. Keep this list in the dated record, not a new tracker.

### Local-comparison plan or retained results, when applicable

- Exact candidate pairs and variable under comparison; task/fixture versions; comparable prompts, context, tools, retries/timeouts; expected outcomes and acceptance criteria fixed before execution. Human agreement on proposed criteria and resource limits must not be invented.
- Multiple representative inputs, clean/authorized-change controls where applicable, planned repeats when variability could change the decision, and limits of reused layouts or single runs.
- Effective model/effort and actual evidence delivery, not just configured labels; portable retained-run/artifact references and content identities when available.
- Fixture author, adjudicator, whether model labels/answer keys were hidden, disagreements, and independence limits. Evaluated agents must not receive answer keys.
- Correctness/completeness, omissions/false alarms, tool recovery, human correction, latency, usage, and cost separately, including failures/timeouts/exclusions and their handling. Preserve SDK estimates versus billing/subscription distinctions; do not claim significance or equivalence from unsupported small gaps.
- Actual authorization and execution status: suggested, preparation approved, execution approved, or completed, with scope. A suggested comparison is not an executed result. Keep the plan proportionate; no mandatory large benchmark or separate artifact is implied.

## Approval and publication

- Record the human's actual approval scope and an attributable conversation/message reference if available. If a stable reference is unavailable, say so and summarize the explicit approval without inventing an ID or timestamp.
- Record the baseline recheck and any reconciliation. Approval for an older proposal does not automatically cover changed cells.
- Record files/cells actually changed, resulting matrix digest when available, and validation commands/results. Passing structural tests do not validate model quality.
- Note partial writes, failed validation, unavailable tools, unresolved uncertainty, and follow-up ownership. Do not claim the update is fully published if the matrix, record, or required checks are incomplete.

Later reviews should refer to earlier records rather than overwrite them. No-change and inconclusive reviews may advance the record of what was checked, but never imply new evidence for cells that were not examined.
