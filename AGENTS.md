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

Read `docs/chat-github-delivery.md` before working on repository delivery, CI, merge or deployment automation. Casa is GitHub-PR-only by owner direction (2026-12-19); the legacy Mac queue is disabled. Normal ChatGPT Chat uses isolated feature branches and PRs, with `validate-casa` and enforced branch rules as the merge gate; no direct pushes to `main`. Merge and auto-merge remain blocked until live protection and required checks are verified. Destructive, authentication/authorization, security, migration, production configuration and similarly high-risk PRs require explicit approval even when checks pass. Do not conflate repo code delivery with Casa Brain/MCP operations.

## Production schema delivery

Read `docs/production-d1.md` for the protected D1 migration process. Keep existing migration files immutable. Separate additive SQL and migration tests from dependent application code into a schema-only PR; merge after explicit approval, then verify the owner-approved production migration workflow succeeded before merging dependent code. Never put Cloudflare credentials in source, chat or PR CI. Do not run automatic restores.

## Household knowledge and attention

- Keep `SearchService` household-scoped and reuse its input schema for HTTP and Brain. Send lookup text in a POST body, not URL query strings. Search summaries are labels, not reference numbers, raw notes or file contents. Opening a result may navigate to its source section rather than a specific registry record.
- `buildHouseholdAttention` derives overdue and next-30-day dates from registry values in the household timezone; it must not invent due dates, write tasks or duplicate calendar events. Both the Home page and Brain consume the same service.
- Preserve the production D1 migration gate for future shared tasks; do not automatically apply migrations to production.

## Household planner

Read `docs/household-planner-release.md` for scope, invariants and the production migration gate. Keep manual HTTP and Casa Brain on the same PlannerService. All record lookups and updates require the authenticated household; edits and completions require the latest revision. Recurring dates are household-local. Costs are integer pence and estimated recurring totals, not actual transactions. Do not expose planner writes through MCP or silently alter weekly rota templates.

Private attachment storage: only authenticated household reads/writes; 768 KiB/file and 20 MiB/household enforced server-side; always force attachment download with no-store. Metadata/Brain never return bytes. File removal requires the current version and explicit manual action. Plain text is reviewed by the user before saving notes; do not claim automatic OCR or malware scanning.

## Household-first navigation

Read `docs/ux-refinement.md`. Keep five primary destinations and grouped secondary views; `src/navigation.ts` maps existing Brain destinations without changing data contracts. Today is a read/action summary, not a full editor. Shared Sheet uses native modal focus isolation, restore focus and protected close. Reuse semantic icons, named/initialled identities, and shared light/dark tokens in `src/ux.css`. Preserve server revisions and existing attachment and calendar safety constraints. Never regenerate screenshot baselines without reviewing their changes.

## Everyday clarity

Use shared area tints and teal primary actions in `src/ux.css`; keep semantic status and labels independent of colour. Use the native disclosure pattern for optional fields and secondary filters; retain mounted form state and expose active filters. Today shortcuts navigate to existing manual actions rather than adding duplicate write paths.
