# Casa Product Design Brief

This document is the product-level design contract for Casa. It governs every screen, workflow, feature, and AI capability unless an explicit product decision intentionally updates it.

## Product promise

Casa is a private, AI-native household operating system. It should make household administration feel lighter by understanding intent, bringing the right context together, and turning that intent into clear, safe action.

Casa should feel:

- Calm: low visual noise, clear hierarchy, no administrative overload.
- Capable: useful actions are close at hand and routine complexity is handled for the household.
- Private: household boundaries, permissions, and data ownership are obvious.
- Unified: features feel like one operating system, not unrelated mini-apps.
- Action-oriented: Casa helps complete things, not merely display information.

Casa should not feel like a corporate SaaS admin console, a database front-end, a generic chatbot wrapped around household data, or a collection of feature-specific visual experiments.

## North-star interaction

**THINK → TELL CASA → DONE**

The fastest path through Casa should usually be expressing intent. The persistent Casa Bar is the primary conversational/action surface: users type or speak naturally, Casa resolves context, invokes deterministic capabilities, and completes the action or presents the smallest necessary confirmation.

Manual controls remain available for discoverability, correction, and trust. AI is the fastest path, not the only path.

After an action, show the resulting state so the user can verify what changed. Routine low-risk reads should feel immediate. Consequential writes should receive proportionate confirmation.

The user should never need to understand Casa's internal services, tool calls, or data model to get something done.

## Core experience principles

- **Calm over density.** Remove information that is not needed for the current decision or action.
- **Outcome over configuration.** Optimise for what the household is trying to achieve, not for exposing every setting.
- **Progressive disclosure.** Show the useful summary first and reveal detail when requested.
- **One clear hierarchy.** Every screen should have an obvious primary purpose and dominant action.
- **Context over repetition.** Reuse known household, person, and object context rather than repeatedly asking for it.
- **Trust through transparency.** Make meaningful changes visible, explain uncertainty, and never imply an action succeeded when it did not.
- **Deterministic underneath.** AI chooses and orchestrates typed capabilities; business rules, authorisation, and state changes remain explicit and testable.
- **Household-first, person-aware.** Model the household and its people separately from login accounts.
- **Mobile-first and touch-first.** The primary experience must work comfortably one-handed on a phone.
- **Consistency over novelty.** Prefer shared patterns and components to clever feature-specific interactions.

## App shell and navigation

Casa should feel spatially simple. Navigation exists to support orientation, but intent and context should do much of the work.

- Keep top-level navigation shallow.
- Do not create a permanent navigation destination for every new capability.
- Keep the Casa Bar persistent or immediately reachable from primary surfaces.
- Preserve context when moving between conversation, entities, and feature surfaces.
- Use predictable back, close, and cancel behaviour.
- Prefer direct navigation to the relevant entity or state over explanatory AI prose when the UI can communicate it better.
- Avoid chains of modals and nested settings screens.

## Information architecture

Organise capabilities around household mental models rather than technical subsystems.

People, home, schedule, money, documents, maintenance, and tasks may each have rich functionality without becoming isolated products.

- Attach new capabilities to an existing household concept whenever natural.
- Dashboards must answer a real question or support an action.
- Summaries should be glanceable.
- Details belong behind deliberate expansion, drill-down, or an entity view.
- Search and Casa Brain may cross feature boundaries while visual screens remain focused.

## Visual language

The visual system should be quiet, premium, and native-feeling rather than decorative. Exact tokens belong in the shared design system; feature code should consume shared tokens and components rather than inventing local styling.

- Neutral base, restrained primary accent, and semantic colours for success, warning, danger, and information.
- Generous spacing and clear grouping instead of heavy boxes and dividers.
- Small, consistent typography scale with strong readability and sentence-case labels.
- Consistent corner radii, borders, shadows, icon treatment, and control heights.
- Use cards only when they create meaningful grouping.
- Avoid feature-specific colour palettes, novelty gradients, decorative charts, and ornamental UI unless they serve information.
- Motion should communicate state or continuity, remain subtle and quick, and never block action.

## Layout and responsive behaviour

- Design phone-first.
- Desktop should use additional space intelligently rather than simply scale the mobile layout.
- Touch targets should normally be at least 44 × 44 CSS pixels.
- Primary actions should remain obvious and comfortably reachable.
- Avoid horizontal scrolling for normal product content.
- Use bottom sheets, dialogs, and popovers only where they reduce context switching.
- Preserve hierarchy across breakpoints.

## Content and microcopy

- Write short, direct, natural language.
- Prefer concrete verbs and household terms over product or engineering jargon.
- Use sentence case.
- Avoid unnecessary exclamation marks, marketing copy, and personality filler.
- Labels should describe actions or objects clearly rather than expose implementation concepts.
- Errors should say what happened, whether anything changed, and what the user can do next.
- Empty states should explain the value of the surface and provide the most useful next action.
- If a result is better represented visually, show it rather than making AI describe it at length.

## Casa Brain and AI behaviour

The LLM is Casa's orchestration brain, not the source of truth. It interprets intent and coordinates the product through a typed capability layer that can also be exposed safely through MCP.

- Use capability-driven, tool-backed actions.
- The model must not invent database operations or bypass domain services.
- Keep responses concise and action-first.
- Ask a question only when missing information materially changes the action or its safety.
- Never claim completion unless the underlying capability confirms success.
- Use household and person context deliberately; never silently mix data across people or scopes.
- Prefer navigate/open-entity effects when a screen provides better context than continued conversation.
- Multi-step orchestration should usually remain invisible unless the user needs to understand a dependency or failure.
- Authorisation, validation, RLS, and business rules remain server-side.
- The system should degrade gracefully when AI is unavailable: core data and important manual actions must remain usable.

## Forms, inputs, and actions

- Prefer smart defaults, prefilled context, and inferred values over asking users to re-enter known information.
- Require only information needed for the current action.
- Validate inline and close to the relevant field or action.
- Do not expose forms that merely mirror database schemas.
- Prefer easy undo for reversible actions where practical.
- Require clear confirmation for irreversible or high-impact actions.
- Use optimistic UI only when failure is rare, recoverable, and unambiguous.

## Required product states

Every feature must intentionally design non-happy-path states.

- **Loading:** preserve orientation without fake precision.
- **Empty:** explain why the surface matters and offer the best next action.
- **Success:** make the changed state visible; avoid redundant celebration.
- **Failure:** preserve user input where possible and provide a clear recovery path.
- **Partial or stale data:** label uncertainty rather than presenting incomplete information as authoritative.
- **Offline or unavailable dependency:** explain what remains usable and what cannot currently be completed.

## Household and person model

- A **Household** is the primary shared context.
- A **Person** is a household member or relevant individual.
- A login **User/Account** is an authentication concept and must not be treated as synonymous with Person.
- Show whose data or responsibility is being viewed when ambiguity matters.
- Person-specific context should be easy to enter and leave without creating app silos.
- Children, dependants, and other people may exist fully in Casa without login accounts.

## Privacy, safety, and trust

- Private by default.
- Use least privilege throughout authentication, APIs, RLS, and tool exposure.
- Secrets and credentials must not be exposed to the browser, model context, or general-purpose tool payloads.
- Use proportionate confirmation for destructive, financial, security-sensitive, or otherwise consequential actions.
- Important AI/tool actions should be auditable.
- Do not silently broaden data scope, permissions, or sharing as part of an unrelated feature.
- Surface uncertainty rather than fabricate confidence.

## Accessibility

Target WCAG 2.2 AA.

- Essential actions must be keyboard accessible on desktop and understandable to screen readers.
- Do not rely on colour alone to communicate state.
- Maintain readable contrast and text sizing, including secondary and disabled states.
- Respect reduced-motion preferences.
- Use explicit labels and accessible names for icon-only controls.

## Feature Design Contract

Before implementation, every substantial feature should answer:

1. **Household outcome:** what real household problem or decision does this improve?
2. **Primary path:** what is the shortest normal path from intent to completed outcome?
3. **Casa Brain path:** can the same outcome be requested naturally through the Casa Bar, and what capability/tool contract supports it?
4. **Manual path:** how can the user inspect, correct, or complete the task without AI?
5. **Context:** which household, person, entity, and prior state does the feature operate on?
6. **Permissions and risk:** what may be read or changed, and which actions need confirmation?
7. **States:** what do loading, empty, success, failure, partial, and unavailable states look like?
8. **Navigation:** where does the feature live, how is it entered, and where does the user land after completion?
9. **Responsive and accessible behaviour:** how does it work on phone, desktop, keyboard, and assistive technology?
10. **Design-system reuse:** which shared components, tokens, and interaction patterns should be reused?
11. **Verification:** what tests prove domain behaviour, capability behaviour, and the critical user flow?

## Definition of Casa-complete

A user-facing feature is not complete until:

- It feels like part of the same product without needing its name or logo to signal that.
- A household member can understand the primary purpose and next action within seconds.
- The fastest path is short, while deeper detail remains available without cluttering the default view.
- Casa Brain and manual UI paths converge on the same deterministic services and resulting state.
- No consequential action is surprising, ambiguous, or falsely reported as complete.
- Applicable non-happy-path states are intentionally handled.
- Shared components and design tokens are reused unless a documented exception is justified.
- The experience works comfortably on mobile and remains coherent on larger screens.

## Anti-patterns

Do not introduce:

- A generic chatbot transcript as the entire interface for a structured workflow.
- A dashboard full of metrics, cards, or charts that does not help the household decide or act.
- Feature-specific colours, navigation, terminology, or component styling that creates a mini-app inside Casa.
- Deeply nested navigation or settings used to expose implementation complexity.
- Duplicate actions with different labels or behaviour on different screens.
- Long modal chains, surprise write operations, or confirmations for trivial low-risk reads.
- Raw technical errors, internal identifiers, database terminology, or tool names shown to household users.
- Heavy animation, decorative UI, or novelty interactions that slow frequent tasks.
- Making AI mandatory for a basic operation that should remain directly inspectable and controllable.

## Governance

The intended precedence is:

**Product vision / explicit current user direction → this Product Design Brief → shared design system and component library → feature specification → implementation**

A lower-level implementation choice must not silently override a higher-level product principle.

If a feature genuinely needs an exception, make it explicit, intentional, documented, and narrowly scoped. If a new pattern is better for Casa generally, update this brief and the shared design system instead of creating a permanent one-off.

Coding agents and contributors must consult this brief before substantial UI or interaction work.

Feature reviews should use the **Feature Design Contract** and **Definition of Casa-complete** as acceptance criteria.

## North-star test

> Would a household member who did not build Casa understand what is happening, know what to do next, and trust that Casa has not done anything surprising?

If not, the feature is not yet designed to the Casa standard.
