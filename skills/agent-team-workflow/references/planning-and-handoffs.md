# Planning and handoffs

Use these prompts and examples to apply the [team foundation](../SKILL.md). Adapt them to the work and existing planning surface. They are not a required document format, new approval mechanism, or instruction to create files.

## Shape a useful team

Start with the outcome and split the work only where independent progress is possible. Research, implementation, and verification are possible responsibilities, not mandatory agent identities. One agent may cover several compatible responsibilities. Preserve independent findings where verification is intended to be independent.

Before adding an agent, ask:

- What substantial result can it own without continual coordination?
- What inputs can it use now, and which are provisional or unavailable?
- Who will integrate and accept the result?
- Will shared files, tools, devices, or mutable artifacts serialize the work anyway?
- Is the coordination cost justified compared with one agent or a bounded read-only investigation?

A Lead is useful when decisions and integration need a clear owner, not as an acknowledgment service. An observer is optional and does not acquire operational authority merely by watching. Roles do not expand tool capabilities or permissions.

## Establish the team-specific brief

Keep approved boundaries distinguishable from ordinary operational updates. An agent-edited plan records intent; it cannot establish or expand human approval.

Capture only what affects execution:

| Question | Useful content |
| --- | --- |
| What are we delivering? | Outcome, non-goals, acceptance criteria, and evidence needed. |
| Who owns what? | Executing owners, integration/acceptance owner, and any independent verification responsibility. |
| What may they do? | Applicable trusted grants, mandatory constraints versus preferences, and decisions reserved for the human. |
| What must be ready? | Usable access, artifacts, tool capabilities, human-assisted steps, and one representative feasibility check. |
| Where do packages meet? | Identified input revisions, provisional assumptions, interfaces, and exclusive resources. |
| What warrants interruption? | Changed scope/criteria, unsafe ownership, missing authority, invalidated dependencies, or a blocker with no useful authorized next move. |
| What limits actually apply? | Any genuine hard ceilings versus review checkpoints, adjustment authority, and integration/cleanup capacity. No default stopwatch is required. |

Do not promise unattended operation without establishing who or what can notice and surface blocked continuations. If supervision is necessary, identify the responsible human, agreed availability, and intervention path. Do not assume that a sleeping machine, stopped session, or paused agent can notify anyone.

## Onboard every participant

Give each participant:

1. An accessible path to `agent-team-workflow/SKILL.md`, the relevant team brief, and necessary specialist guidance. Resolve the actual installed paths; respect disabled resources.
2. Its outcome, acceptance evidence, scope boundaries, and tools/capabilities it can actually use.
3. Relevant existing evidence, input revisions, dependencies, resource ownership, and the destination for its result.
4. Applicable authorization through a supported trusted input path—not only a peer's assertion or link to an editable plan.

Do not copy the full team history into each assignment. Supply enough context for independent work, and require reading the foundation explicitly rather than assuming another session loaded it.

### Example assignment

> Own the parser migration for the three named consumers, including ordinary corrections and validation under your established permissions. Preserve public behavior and error semantics; changing those is outside this package. You own the parser and its unit tests; another worker owns consumer edits. Coordinate interface questions directly, without editing each other's files.
>
> First expose a representative compatibility check; then continue independently unless it reveals a contract conflict. Deliver the identified source revision, consumer compatibility evidence, material gaps, and remaining cleanup to the integration owner. The suggested helper extraction is a preference, not a required design.

This is an example of assignment structure, not permission to perform that migration. Necessary build, device, account, or other permissions must actually be established for the participant.

## Use meaningful checkpoints

Good checkpoints expose consequential information early without making all progress await review:

- A representative input cannot be handled by the proposed design.
- A required environment is available but lacks usable authentication.
- A capture method shows an outcome but cannot establish the timing claim.
- A provisional interface changed and invalidates a consumer's assumptions.

Poor checkpoints ask for permission to edit the next file, rerun a corrected test, or continue an already authorized investigation.

### Report an adapted approach, not a permission loop

> The transient-label assertion missed an event the recording captured. I am changing the observation method for related cases to stable outcome checks, with separate visual evidence. This remains within the approved verification scope; no response is needed. I will not replay the state-changing action unless its outcome can be reconciled and repetition is authorized.

If the alternate method was mandatory or changes the acceptance claim, request the appropriate decision rather than treating it as a preference.

### Escalate an actionable exception

> The available evidence cannot distinguish the two required timing behaviors. Functional observations are complete; strict timing equivalence remains unverified. I can continue independent compatibility work. I recommend the identified measurement change, which requires additional permission; otherwise this claim remains open. Decision needed from the designated authority: authorize the measurement or explicitly disposition the limitation.

Minor recovered failures can remain in retained logs. Escalate the consequential failed approach or changed assumption, not every intermediate error.

## Transfer safely

Before an exclusive resource changes hands, establish:

- What work is complete, still running, stopped, or retained.
- That conflicting operations actually quiesced or are safely isolated.
- What cleanup remains and who owns it.
- Who now acquires control, with what authority.

For example, publishing a build does not release the build workspace; stopping a worker's future messages does not stop its running build. If the prior holder is unreachable, safe recovery needs appropriate authorization and evidence of isolation—not a guessed timeout.

A result awaiting review can coexist with released resources. A worker asked for corrections may need to reacquire them. Keep those facts distinct.

## Release a result without crossing instructions

Before freezing a result:

1. Identify the source/artifact revision and evidence that actually applies to it.
2. Disposition outstanding correction requests: included, explicitly withdrawn, or deferred to a named later revision with the appropriate acceptance decision.
3. Notify affected consumers of material changes and reassess invalidated inputs.
4. Keep released artifacts stable. A subsequent change gets a new identity and updated evidence where needed.

When resuming from queued work, check the current disposition before executing an older request. An old correction must not silently reopen an accepted candidate. This check belongs at release/resumption boundaries, not before every edit.

## Make the handoff actionable

Include the relevant facts, not a ceremonial form:

- **Result and revision:** what was delivered, against which inputs.
- **Evidence:** what was inspected or actually run, with accessible references.
- **Qualifications:** material gaps and their effect on acceptance.
- **Remaining work:** what is complete, in progress, blocked, or awaiting review.
- **Resources:** released, retained, or still active; cleanup owner.
- **Next action:** who should do what, and whether a response is required.

Example:

> Parser migration revision R3 is submitted for review. Compatibility checks passed for the three specified consumers. Concurrent cancellation was not exercised, so no claim is made about it; it is outside this package's agreed criteria. The workspace is released and no operations remain active. Consumer integration is still in progress with its owner. Please review R3 and continue integration under your existing assignment.

For material qualifications, distinguish:

| Qualification | Meaning |
| --- | --- |
| Observed defect | Evidence shows behavior conflicting with the intended outcome. |
| Failed verification | An attempted check did not establish the claim; it may be a product issue, environment issue, or observation failure. Explain which is known. |
| Prior unresolved finding | Existing uncertainty remains; state whether this work changes its impact. |
| Not exercised | No verification of that behavior was performed; do not describe it as a failed test or a new defect. |

Acceptance decisions must preserve findings and uncertainty. When replacing tests or other validation, map guarantees retained, moved to another method, or no longer established. Lower test counts neither prove nor disprove equivalent coverage.

If using Pi `/team`, follow its current tool contract: progress uses `status`; actual answers use `reply`; returning completed work for continuation of an existing authorized assignment uses an assignment-linked `handoff` with `actionable: true`. That message does not grant new scope, transfer exclusive control, or guarantee execution. Inspect reported delivery blockers rather than polling or resending stored messages.

## Keep the current phase clear

At meaningful transitions, update the existing summary, for example:

> Revision R3: parser package accepted; consumer integration active; timing claim remains unresolved with the acceptance owner. Next: integration owner validates the combined result. Prior deadline is historical; any new work must have applicable current authority.

Initial submission, acceptance, human review, and a new revision are different phases. Before offering advice or resuming execution, establish which one applies. A new revision is not an automatic renewal of permissions or limits.
