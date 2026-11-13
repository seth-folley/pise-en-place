# OpenAI model reference

Back to the [maintenance workflow](../SKILL.md).

**Verified against official documentation: 2026-11-12.** This is historical background for researching proposals, not an approved mapping or a live registry. Recheck relevant official sources for each review and record their retrieval dates. Do not derive mappings solely from vendor descriptions, prices, or capability lists. Routine model-selection agents do not need this reference.

This is a curated starting set, not the full catalog or proof of access in any particular environment. Model names, prices, reasoning settings, and availability can change.

## Sources

- [OpenAI model catalog](https://developers.openai.com/api/docs/models)
- [OpenAI model-selection guide](https://developers.openai.com/api/docs/guides/model-selection)
- [Interactive model-selection guide](https://learn.chatgpt.com/docs/model-selection)
- [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)
- [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)
- [GPT-6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol)
- [GPT-6 Astra](https://developers.openai.com/api/docs/models/gpt-6-astra)
- [API pricing](https://developers.openai.com/api/docs/pricing)
- [Codex / ChatGPT model availability](https://developers.openai.com/codex/models)
- [Pi model catalog](https://pi.dev/models)

Official documentation pages can also be fetched as Markdown by appending `.md` to the page path. Recheck relevant model pages and pricing before relying on exact limits or rates. Consult the installed Pi documentation for version-specific integration behavior.

## Task-specific guidance versus measured evidence

The interactive guide can suggest candidates for particular tasks and human priorities. Inspect the relevant task and priority rather than treating its default selection as universal. Its selector's recommendation data and rationale may be in a linked JavaScript asset rather than the Markdown page; inspect the published text/data without executing remote code. Record the page and relevant asset URL/version, retrieval date, selected task/priority, recommended pair, and short decision-critical rationale in an approved review record.

Distinguish tested configurations from editorial effort choices, category fallbacks, and recommendations that substitute a current model for an older evaluated identity. Preserve the older model's identity in historical results. A priority slider is not a measured quality/cost curve or the human's preference, and a visual-control recommendation does not establish visual-regression detection or complete QA suitability. Vendor guidance supplies hypotheses, not approval authority or a replacement for task-specific evidence and marginal-benefit checks. If the rationale cannot be retrieved, report that gap rather than attributing a measured basis to the visible recommendation.

This section is source-reading guidance, not a refresh of the dated model facts below.

## Published model facts

Rates below are **standard API USD per million text tokens**, not subscription charges, observed run costs, or all-inclusive estimates.

| API model ID | OpenAI's positioning | Input | Cached input | Output | API reasoning effort |
| --- | --- | ---: | ---: | ---: | --- |
| `gpt-6-luna` | Efficient, focused, high-volume tasks | $0.10 | $0.01 | $0.50 | none, low, medium, high, xhigh, max |
| `gpt-6.1-terra` | Fast visual reasoning, precise computer use, natural writing | $1 | $0.05 | $5 | none, low, medium, high, xhigh, max |
| `gpt-6.1-sol` | Near-Astra performance for complex work at lower cost | $2 | $0.10 | $10 | low, medium, high, xhigh, max |
| `gpt-6-astra` | Most capable model for the most demanding work | $10 | $1 | $50 | low, medium, high, xhigh, max |

All four document text/image input, text output, structured outputs, function calling, a 1,050,000-token API context window, a 922,000-token maximum input, and 128,000 maximum output tokens. Do not assume those API limits are the effective limits of Pi, a subscription connection, or the target workflow. Input/output budgets share context, and integration limits may be smaller.

Use the Responses API for tool-based integrations. Sol and Terra require it for tool calling; Luna's Chat Completions function calling requires reasoning effort `none`. Model support for OpenAI-hosted tools is separate from the tools exposed by the local harness.

### Cost qualifications

- For these four models, prompts over 272K input tokens have 2x input/cache rates and 1.5x output rates for the full request. A large context window does not mean large prompts are free of tradeoffs.
- Cache writes are separately priced. Do not apply a cached-input rate to the entire prompt or assume cache hits.
- Fast mode is 2x standard; Batch and Flex are 50% of standard where supported. Sol also documents Ultrafast at 6x standard. Availability and other premiums must be checked for the actual endpoint.
- Tool charges, reasoning/output consumption, context size, retries, and verification affect the total. Do not estimate savings solely from the table's price ratios.
- Subscription usage and API billing are different. Sol's page explicitly distinguishes its Codex/ChatGPT Work default context and subscription long-context treatment from API pricing.

## Specialized tasks and Pi boundaries

These integration distinctions are outside the agent/chat matrix. They do not supply alternative model mappings.

| Need | Integration distinction |
| --- | --- |
| Understand screenshots or images | These chat models accept images; confirm the target connection and tools actually pass them through. |
| Generate or edit images | Choose an available image-generation model from the catalog, not a text-output model merely because it accepts image input. |
| Realtime speech, transcription, speech output | Choose the matching audio/realtime endpoint and model; do not infer audio support from chat vision capabilities. |
| Embeddings or moderation | Use the dedicated model and API for the job rather than assuming a chat model is interchangeable. |
| Typed classification | Prefer a supported classifier execution path for bounded choice/bool/score questions; do not treat a classifier as a chat worker. |

Pi 1.5.2 documents `openai/gpt-6-luna` as a classifier through the Decisions API. It requires API-key authentication; ChatGPT sign-in credentials do not work for that endpoint. Credential precedence can make it unavailable even when an API key exists. Report the mismatch; do not log the user out or alter authentication without authorization.

When `codemode` is available, discover candidates with `models.getAvailableOfType("chat")`, `models.getAvailableOfType("classifier")`, or `models.getAvailableOfType("image")` and filter to the intended OpenAI connection. A configured credential does not guarantee a successful request or quota. The same model ID can occur in different model types; preserve both type and provider.

`models.classify()` and `models.generateImages()` run their respective non-chat types, not arbitrary chat models. Chat work requires a supported agent/delegation interface. Pi support for a specific image or audio model must be established separately; the OpenAI catalog alone does not prove it is integrated. Non-chat execution results require checking `stopReason` and errors before using output.

Do not copy raw API model names or reasoning levels into Pi configuration without checking the installed provider catalog and the target workflow's accepted values. `openai` and `openai-codex` are different connections; neither access nor billing is implied by the other.
