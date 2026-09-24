# Casa

Casa is a private, AI-native household operating system. The web app and its future external integrations share one typed capability layer so the LLM can operate Casa without receiving direct database or framework access.

## Casa Brain v1

Casa Brain v1 establishes the execution architecture before choosing the long-term LLM provider:

- a canonical Zod-backed Casa Tool Registry;
- source-, role-, risk- and confirmation-aware tool execution;
- bounded multi-step LLM orchestration instead of single-shot intent parsing;
- persistent short conversation context per user and household;
- deterministic household search across people, household metadata and calendar events;
- UI effects such as navigation as typed tools rather than model-written routes;
- a tool audit trail with source, request ID, status and duration;
- an MCP adapter derived from the same registry, exposing only the explicitly permitted external subset.

The LLM is deliberately provider-neutral. `OpenAIProvider` is an adapter, not the architecture: a low-cost/local provider can implement the same `AIProvider.next()` interface later without changing Casa capabilities.

## Local development

Casa is pinned operationally to Node 22/npm 10 through the Brain Drain runtime. For a local terminal, either use Node 22 directly or run:

```sh
sh scripts/dev-node22.sh
```

Then open the Vite URL shown in the terminal. Environment variables are documented in `.env.example` and deployment details are in `docs/DEPLOYMENT.md`.

## Validation

```sh
npm run validate
npm run test:e2e
```

The Brain Drain automation runs both under Node 22 before a task can be committed and pushed.
