# Casa architecture

## Core rule

Casa is capability-driven. Neither the in-app LLM nor a future ChatGPT/MCP client receives raw D1 access, React state access or permission to construct arbitrary routes. Both must act through the same typed Casa Tool Registry.

```text
User text / voice
       |
       v
Casa Brain (AIProvider + bounded orchestrator)
       |
       v
Canonical Casa Tool Registry
       |
       +---- domain services ---- repositories ---- D1
       |
       +---- typed UI effects ---- React client
       |
       +---- MCP adapter --------- external agent clients
```

## Brain loop

`CasaAssistant` loads a small amount of per-user conversation context, adds the current message, and asks the configured `AIProvider` for exactly one next decision. A decision is one of:

1. call one registered tool;
2. ask one clarification;
3. return the final user-facing answer.

After every tool call, the validated tool result is appended as an authoritative tool observation and the provider is called again. The loop is capped at six tool steps, preventing an uncontrolled agent loop.

The provider may reason about tools, but it cannot claim a write succeeded before the orchestrator has a successful tool result.

## Tool registry

Each tool declares:

- name and description;
- Zod input/output schemas;
- risk: `read`, `reversible-write`, `destructive`, or `ui`;
- confirmation policy;
- allowed household roles;
- allowed invocation sources;
- MCP exposure policy;
- deterministic executor.

This metadata is the source of truth for the in-app brain and MCP adapter.

## Search and navigation

`household.search` gives the brain deterministic retrieval across current household metadata, people and calendar events. It is deliberately narrow in v1 and will grow as Casa gains bills, documents, property, routines and other entities.

`ui.navigate` emits a typed client effect. The React app maps that semantic target onto its own UI state. This avoids teaching the model implementation-specific routes.

## Persistence

Brain v1 adds:

- `casa_conversation_turns`: short per-user/per-household conversational continuity;
- `casa_tool_audit`: tool source, request correlation ID, status, error class and duration.

Tool results are not treated as model memory. Domain truth remains in normalized Casa tables.

## Provider boundary

`AIProvider.next(messages, context)` is intentionally small. The current OpenAI adapter uses structured output, but another hosted, Cloudflare, local or hybrid model can implement this interface later. Choosing the low-latency/low-cost provider is a separate concern from Casa's execution architecture.
