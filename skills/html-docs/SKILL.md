---
name: html-docs
description: Create or improve self-contained HTML documents that explain ideas, compare options, or communicate systems and flows with diagrams. Use for requests such as "create an HTML doc for XYZ," visual explainers, technical proposals, architecture walkthroughs, and diagram-rich documents; not general website or application development.
---

# HTML Docs

Turn the user's subject into a clear visual explanation, not a decorative web page. Reduce presentation guesswork while letting the content determine the structure.

## Scope and defaults

- Treat requests to discuss or propose a document as discussion, not permission to write files.
- For an authorized creation request, default to one self-contained `.html` file with embedded CSS, system fonts, and no external dependencies. It should open directly from disk without a server, build step, or network access.
- Prefer semantic HTML, CSS, and inline SVG. Avoid JavaScript unless it materially helps the reader; essential explanations must remain available without it.
- Follow explicit user requirements, project guidance, and existing document conventions over these defaults. Disclose any necessary departure from the single-file/offline contract.
- Use the bundled dark presentation style by default: charcoal canvas, off-white text, restrained violet/teal accents, system fonts, and light print output. Explicit user requirements and an existing project's document style take precedence; do not ask the user to reapprove this default on every document.
- Do not add generators, commands, publishing, analytics, dependencies, or persistent settings as a side effect of authoring a document.

## 1. Establish the communication goal

Identify from the request and available context:

- **Reader:** who needs to understand this, and what do they already know?
- **Takeaway:** what should they understand, decide, or do afterward?
- **Evidence:** which supplied material or inspected sources support the explanation?
- **Destination:** where should the HTML file be written?

Ask only about missing information that materially changes the result. Infer a reasonable audience and scope when low-risk, and briefly state those assumptions. Use an explicit destination or an unambiguous project convention; otherwise ask where to save the file. Do not silently overwrite an unrelated artifact.

Inspect relevant source material narrowly. Distinguish verified behavior, proposals, assumptions, and unknowns. Do not invent metrics, citations, system components, or implementation guarantees for visual completeness. Preserve useful source links or repository-relative file references, but do not copy machine-specific absolute paths or private session content into a shareable artifact without authorization.

## 2. Choose an explanation pattern

Use these as flexible recipes, not mandatory section lists:

| Reader's need | Useful progression | Starter file |
| --- | --- | --- |
| Understand an idea | Main takeaway → mental model → example → implications | `assets/explainer.html` |
| Compare options | Decision → alternatives → meaningful tradeoffs → recommendation and caveats | `assets/decision-brief.html` |
| Understand a system or flow | Purpose and boundary → overview → walkthrough → important failure paths | `assets/system-walkthrough.html` |

Combine patterns only when helpful. A short explanation does not need an executive summary, navigation, and a conclusion that repeat the same content. For a substantial document, briefly state the intended structure before writing; do not introduce another approval gate unless consequential choices remain unresolved.

Lead with the takeaway. Use concrete headings, short paragraphs, descriptive labels, and examples. Keep detail near the visual it explains. Include a recommendation only when the task calls for one and the evidence supports it.

### Adapt the starter, not its conclusions

1. Resolve the selected asset relative to this skill's directory, not the working directory. Read only the needed starter; do not load all three by default.
2. Copy its contents to the agreed output location. These are plain HTML authoring starters with worked, illustrative examples—not a template engine, data schema, or generator. Never overwrite the bundled asset while creating a user's document.
3. Keep the embedded base CSS and design tokens as the starting point. Each file deliberately includes the same stylesheet so it works alone; no sibling stylesheet or network request is required. Remove unused rules from the output if useful. When maintaining the bundled templates themselves, keep their base stylesheets synchronized; the source tests check for drift.
4. Replace the entire example: page title, description, masthead/status, headings, prose, table rows, diagrams, captions, accessible names, and footer. Remove authoring comments and example-only labels. Do not carry over sample recommendations, conceptual behavior labels, or verification claims unless they accurately describe the new subject.
5. Add, remove, or combine sections as the explanation requires. Borrow components from another starter only when needed, preserve logical heading order, and make all IDs unique when combining figures.
6. Adapt the visuals as well as the prose. When changing an SVG, update its geometry, arrow labels, accessible description, caption, and walkthrough together; recheck longer labels for clipping.

`assets/style-preview.html` is the original approved style study, retained for visual reference. It is not the authoring starter; its historical proposal labels are not the current template status. The working defaults live in the three starters above. No preview/sample branding should leak into a finished document.

## 3. Make diagrams carry meaning

Choose the simplest representation that expresses the relationships:

- **HTML/CSS:** ordered steps, grouped concepts, side-by-side comparisons, simple stages. Use normal document flow rather than fragile absolute positioning.
- **Inline SVG:** connected nodes, directional arrows, labeled edges, sequence lanes, or boundaries needing precise placement.
- **Tables:** comparisons whose meaning depends on aligned rows and columns. Use actual table markup, not a diagram of a table.

Do not introduce Mermaid, remote diagram services, canvas rendering, or another diagram runtime by default. If explicitly required, explain any dependency/offline tradeoff; do not leave raw diagram syntax where a rendered visual was requested.

For every diagram:

1. Decide what question it answers. Omit it if it only repeats a list without clarifying a relationship.
2. Use consistent direction, clear start/end points where applicable, and explicit boundary labels.
3. Label important arrows with their meaning, not just their endpoints. Distinguish control flow, data flow, and conceptual relationships when they coexist.
4. Distinguish current behavior from proposed behavior, and supported details from illustrative simplifications.
5. Use color as reinforcement, never as the only carrier of meaning. Add text labels or a legend for non-obvious conventions.
6. Keep labels readable at the intended display size. Prefer splitting an overcrowded diagram to shrinking its text.
7. Provide a nearby caption or textual walkthrough that conveys the essential relationships without seeing the image.

For SVG, use a `viewBox`, responsive sizing, sufficient space around labels and arrowheads, and document-unique IDs for markers and accessible names. Give meaningful standalone SVGs an accessible title/description (for example, `role="img"` with `aria-labelledby` pointing to `<title>` and `<desc>`). Treat purely decorative graphics as decorative instead.

## 4. Build a readable, portable document

- Include a doctype, document language, UTF-8 charset, meaningful page title, and viewport metadata.
- Use a `main` landmark, one primary heading, logical heading order, and appropriate sections, lists, figures, and tables.
- Centralize colors, spacing, typography, and border choices in a small set of CSS custom properties so later styling changes stay local.
- Keep body text comfortably sized, line lengths bounded, and whitespace intentional. Use cards only for genuinely distinct groups, not every paragraph.
- Use a restrained palette with strong text/background contrast. Prefer clarity over gradients, decorative badges, oversized hero areas, and animation.
- Let columns stack on narrow screens. Prevent page-wide horizontal overflow; if a wide table or diagram must scroll, confine scrolling to a labeled region and keep text readable.
- Use real links with descriptive text. Ensure interactive elements are keyboard-accessible with visible focus. Native elements such as `details` are preferable to custom controls when useful.
- Add print styles: readable dark text on a light background, no clipped scroll containers or hidden essential content, and sensible page breaks. Avoid forcing a large section onto one page.
- Escape source text and code examples as text. Do not interpolate untrusted material into executable HTML, scripts, handlers, or unsafe URL schemes. Do not embed credentials or tracking.
- Embed essential assets; avoid CDN scripts, web fonts, remote images, imports, and fetches in the default artifact. Ordinary source hyperlinks may point outside the document but must not be required to render it.

## 5. Validate the artifact

Review both communication and mechanics:

- Does the opening answer the reader's main question?
- Are claims supported, qualifications visible, and diagram relationships consistent with the prose and sources?
- Are links, anchor targets, SVG references, and IDs coherent, with no placeholders left behind?
- Does the file meet the promised single-file/offline behavior?
- Are headings, accessible diagram explanations, contrast, keyboard behavior, and print rules present where applicable?

When browser tools are available, open the actual file and inspect a representative desktop width and a narrow viewport. Check text wrapping, SVG labels and arrowheads, overflow, link/navigation behavior, any interactions, and print preview when supported. Correct rendering defects before handing off. Use available tooling; do not install a browser stack or start a server solely for this task without approval.

If rendering tools are unavailable, perform a source-level review and explicitly say the visual result was not browser-verified. Never present successful file creation or static checks as proof that layout, accessibility, or printing works.

## 6. Hand off concisely

Report:

- the output path as a clickable file link when supported;
- one sentence describing the document and its main visual;
- what was actually checked, plus any remaining limitations or dependencies.

Do not automatically open an application, publish, upload, or share the document. Do not paste the entire HTML into the final response when it has already been saved unless requested.
