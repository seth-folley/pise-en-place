---
name: model-selection
description: Classify an agent assignment by task family, complexity, and responsibility, then look up its OpenAI model and reasoning effort. Use when choosing models for implementers, reviewers, leads, advisors, QA/visual testers, researchers, or other agent work. Report mapping gaps without inventing a model choice. Does not switch models or launch agents.
---

# Model selection

**Classify the assignment, then follow the matrix.** The human maintains the model and reasoning-effort mappings; the agent chooses the closest matching classification, not its own model-selection strategy.

**Current status:** All ten task families are populated for all three complexities and both responsibilities (60 cells). Do not fill the gaps from model names, vendor descriptions, remembered defaults, or personal preferences.

## 1. Identify the assignment

Determine what work the model choice covers: an entire job or an individual delegated contribution. Use the outcome and context already supplied. Do not classify only the first step of a larger assignment, and do not transfer the parent's classification automatically to its children.

Agent titles are clues, not lookup keys. An implementer, lead, advisor, QA agent, or researcher can perform different task families at different complexities. Classify the work actually assigned.

Respect explicit user model choices and binding workflow constraints. This skill does not authorize model switches, settings edits, agent launches, or paid comparison runs; act only within existing authorization. Responsibility labels do not grant tools or permissions.

## 2. Choose the closest task family

These descriptions are anchors, not an exhaustive list or exact-match requirements. Classify by the primary outcome: what must this assignment deliver to count as successful?

| Task family | Primary deliverable | Includes |
| --- | --- | --- |
| Codebase discovery | A map of relevant code and existing patterns | Finding definitions, callers, tests, dependencies |
| Research | An evidence-backed answer to a question | API research, source comparison, explaining behavior |
| Diagnosis | An explanation of a failure and its cause | Reproduction, hypothesis testing, failure analysis |
| Design and planning | An actionable approach | Architecture, interfaces, implementation plans, QA plans |
| Implementation | Working changes with appropriate tests | Features, fixes, refactors, migrations, test automation |
| Review | Independent assessment of a defined candidate | Coding patterns, feature completeness, regression parity, security |
| QA assessment | Verified behavior or a complete QA assessment | UI execution, exploration, integrated functional/visual evidence, coverage gaps |
| Visual verification | An appearance-focused assessment against references or visual requirements | Screenshot comparison, layout, typography, visual regressions |
| Coordination and integration | A completed outcome assembled from multiple contributions | Delegation, dependency management, reconciling changes, resolving gaps |
| Communication | Accurate material tailored to an audience | Documentation, handoffs, QA notes, reports, decision briefs |

Boundaries and mixed assignments:

- Writing automated tests is Implementation; exercising them to assess a feature is QA assessment; investigating a failure is Diagnosis.
- Developing an approach is Design and planning; independently challenging a proposed approach is Review. Research gathers and interprets evidence; planning uses evidence to choose an approach.
- For a mixed assignment, choose the family that best represents successful completion, not the first activity or the one using the most tools. Reading files during implementation does not make it Codebase discovery.
- A QA owner can plan coverage, write scripts, execute them, analyze failures, and produce comparison videos under QA assessment when the central deliverable is a verified assessment. A separately delegated script-writing task is Implementation.
- Choose Visual verification when the primary deliverable is an appearance-focused assessment. Choose QA assessment for behavioral verification or an integrated QA outcome, even when visual comparison is supporting work. Classify separately delegated contributions independently. A visual-only auditor can also be an Outcome owner.
- A lead delivering a feature through other agents fits Coordination and integration. An advisor asked only to develop an approach fits Design and planning; asked to challenge an existing approach, Review.

## 3. Classify complexity

| Complexity | Definition | Typical examples |
| --- | --- | --- |
| Bounded | Requirements and approach are clear; decisions are local and follow established patterns. | Implement a specified component; review one coding convention; verify a defined UI flow |
| Investigative | The goal is clear, but completing it requires discovery, judgment, or resolving interacting behavior. | Investigate a regression; implement a feature with unresolved edge cases; derive QA coverage across related screens |
| Systemic | Success requires reconciling cross-cutting dependencies, competing constraints, or consequences across a broader system. | Design a migration across subsystems; coordinate interdependent workstreams; assess architectural or cross-platform behavioral parity |

- Choose the highest level **materially required** to complete the assignment, not a hypothetical worst case. Account for necessary supporting work in a mixed assignment rather than averaging away its difficult parts.
- Size is not complexity. A large mechanical change can be Bounded. A focused concurrency review can be Systemic.
- Having a plan does not automatically make implementation Bounded: the plan may leave difficult decisions unresolved.
- File count, output length, unfamiliarity, and role seniority alone do not determine complexity. Classify the reasoning required.

## 4. Identify responsibility

| Responsibility | What the agent owns |
| --- | --- |
| Specialist | A defined contribution and clear handoff; another agent owns the combined outcome |
| Outcome owner | Completion of the assignment, including integration, verification gaps, and resolution of conflicting results |

Choose Outcome owner when the agent must resolve remaining gaps in the overall assigned outcome; otherwise choose Specialist. Specialists still own the quality and completeness of their contributions—this is not a permission to hand off avoidable unfinished work.

Responsibility is relative to the assignment, not whether the agent is the main session or a child. A delegated agent can own an entire outcome. Independence is a requirement of Review, not a third responsibility value: a reviewer can be a specialist or own the complete review.

## 5. Look up the model and reasoning effort

Use the task-family row and the complexity/responsibility column. Each populated cell will prescribe **one model + reasoning effort**. Different cells may intentionally share a mapping. Apply both values together; do not independently optimize the model or effort.

**Pending** means no mapping has been chosen yet. It is not a fallback model or permission to improvise. Return the classification and say the mapping is pending; do not claim this matrix selected an existing session model or configured default. Completing the matrix is a separate human decision, not part of using it.

| Task family | Bounded specialist | Bounded owner | Investigative specialist | Investigative owner | Systemic specialist | Systemic owner |
| --- | --- | --- | --- | --- | --- | --- |
| Codebase discovery | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Research | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Diagnosis | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Design and planning | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Implementation | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + max | GPT-6.2 Sol + max |
| Review | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + xhigh | GPT-6.2 Sol + xhigh |
| QA assessment | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Visual verification | GPT-6.1 Terra + medium | GPT-6.1 Terra + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Coordination and integration | GPT-6.2 Sol + medium | GPT-6.2 Sol + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |
| Communication | GPT-6.1 Terra + medium | GPT-6.1 Terra + medium | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high | GPT-6.2 Sol + high |

Here, “owner” abbreviates Outcome owner.

### Resolve ambiguity without bypassing the matrix

An imperfect fit is expected and does not prevent classification. Choose the closest description using the primary outcome, materially required reasoning, and actual responsibility. Briefly explain a non-obvious classification; do not invent an “Other” category or skip directly to a model.

Use available assignment context to resolve uncertainty. Ask for clarification only when missing information could materially change the selection—not merely because no description matches exactly. A pending cell is a mapping gap, not a reason to keep questioning a sufficiently clear assignment.

If the assignment materially changes, reclassify it and consult the matrix again. Do not silently escalate to another model or increase effort outside the mapping.

### Check feasibility, not alternative rankings

Once a cell is populated, confirm that its model and effort are supported by the intended provider and execution interface before presenting them as runnable. Keep OpenAI API and subscription connections distinct; do not guess provider/model IDs. Check required tools and modalities against the actual agent interface. These are feasibility checks, not additional selection dimensions.

If the mapped choice is unavailable or incompatible, retain the classification and report the specific blocker; do not reclassify the task to obtain an available model or silently substitute another choice. If availability cannot be checked, label it unverified. This skill does not authorize changes to authentication, provider setup, or defaults.

Use this skill's matrix as the selection policy. Do not research benchmarks, reconstruct the rationale behind mappings, or consult maintenance material to choose a model. Report a missing or blocked mapping without trying to repair it. The matrix covers agent/chat assignments, not selection of separate image-generation, audio, embedding, or classifier services.

## Keep the result short

Normally report one line: **Task family · Complexity · Responsibility → model + effort**, with a brief rationale only when the classification is non-obvious. For a Pending cell, use **mapping pending** in place of the model and effort. State any explicit user override or feasibility blocker rather than disguising it as a matrix result.

Classification and lookup examples:

- An implementer follows a detailed plan for a local change and its tests, handing off to an integrating lead: **Implementation · Bounded · Specialist → GPT-6.2 Sol + medium**.
- A focused reviewer traces lifecycle interactions across subsystems to assess regression parity, returning findings to a review owner: **Review · Systemic · Specialist → GPT-6.2 Sol + xhigh**. Narrow scope does not make the reasoning local.
- A lead resolves dependencies and conflicting implementation/QA results across interdependent workstreams: **Coordination and integration · Systemic · Outcome owner → GPT-6.2 Sol + high**.
- A QA agent owns coverage discovery, UI scripts, execution, failure analysis, and visual evidence for related screens with unresolved edge cases: **QA assessment · Investigative · Outcome owner → GPT-6.2 Sol + high**.
- A visual auditor owns comparison of a specified screenshot pair against approved layout requirements: **Visual verification · Bounded · Outcome owner → GPT-6.1 Terra + medium**.
- A researcher compares APIs against stated requirements and hands off an evidence-backed answer: **Research · Investigative · Specialist → GPT-6.2 Sol + high**.
