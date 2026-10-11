# Casa Agent Instructions

These instructions apply to all automated or agent-assisted development in this repository.

## Required product context

Before designing, implementing, reviewing, or materially modifying any user-facing Casa feature, read:

- `docs/product-design-brief.md`

Treat that document as a required project-level product contract, not optional design inspiration.

## Instruction precedence

For product and UX decisions, use this order:

1. Explicit current user direction and product vision
2. `docs/product-design-brief.md`
3. Shared Casa design system, primitives, and component library
4. Feature-specific specification
5. Implementation details

A lower-level implementation choice must not silently override a higher-level product principle.

If a feature genuinely requires an exception, make the exception explicit, intentional, documented, and narrowly scoped. If a new pattern is better for Casa generally, update the shared product brief and design system rather than creating a permanent one-off.

## User-facing feature requirement

For every substantial user-facing feature or material UX change:

- Use the **Feature Design Contract** in `docs/product-design-brief.md` during planning.
- Use the **Definition of Casa-complete** during implementation review and acceptance.
- Reuse shared components, design tokens, navigation patterns, and interaction primitives wherever possible.
- Keep Casa Brain and manual UI paths converged on the same deterministic capability/service layer and resulting state.
- Intentionally handle applicable loading, empty, success, failure, partial/stale, unavailable/offline, accessibility, privacy, and consequential-action states.
- Do not introduce feature-local visual or interaction conventions without a documented reason.
- Include product-design compliance in verification, not only technical correctness.

## Product character

Every feature should reinforce Casa as a calm, capable, private, unified, and action-oriented household operating system.

The default interaction philosophy is:

**THINK → TELL CASA → DONE**

Preserve inspectable and controllable manual paths. AI should orchestrate typed deterministic capabilities; it must not become a second, inconsistent implementation path.

## North-star review question

Before considering user-facing work complete, ask:

> Would a household member who did not build Casa understand what is happening, know what to do next, and trust that Casa has not done anything surprising?

If not, the feature is not yet complete.

## Repository delivery workflow

Read `docs/chat-github-delivery.md` before working on repository delivery, CI, merge or deployment automation. Casa's ChatGPT-to-GitHub workflow is currently **staged**, not fully cut over: the legacy Mac queue remains enabled until private-repo protection, auto-merge and Workers deployment are verified. After cutover, normal ChatGPT Chat uses feature branches and PRs, with `validate-casa` and branch rules as the merge gate; no direct pushes to `main`. Destructive, authentication/authorization, security, migration, production configuration and similarly high-risk PRs require explicit approval even when checks pass. Do not conflate repo code delivery with Casa Brain/MCP operations.
