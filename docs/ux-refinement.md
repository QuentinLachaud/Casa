# Casa household-first experience — BMAD full track

Owner authorised the UX audit recommendations. Base 598f934. Follow the product design brief. Goal: household members understand what to do and find information quickly. No migration, financial calculation, authorisation, external calendar or production configuration changes.

## Stories and acceptance

1. Five destinations: Today, Tasks (To-do, Shopping, Plans), Schedule (Calendar, weekly Rota, dated Agenda), Library (Property, Services, Documents, Assets, Money), Family. Preserve all existing manual actions and Brain route identifiers. Search opens the matching context. Mobile five touch-friendly destinations; desktop sidebar.
2. Today: compact greeting/date and visible search; actionable due tasks, dated upcoming events, renewals, plan/warranty dates and compact responsibilities. Label loading, failure, empty and truncated data. No full planner editor on Today.
3. Tasks: leading completion, readable dates and person identity, repeat marker, edit and archive/undo in contextual menu. Shared accessible editor sheet with save/cancel and unsaved-change handling. Keep filters and revision checks.
4. Schedule: group calendar, recurring template and dated exceptions; preserve all existing operations and conflict checks.
5. Library: icons, cost frequency, deadlines, record previews, filters, attachments, budget summaries. Keep existing services/calculations. Casa Brain: contextual examples, bounded dismissible results and confirmation safety.
6. Shared visual primitives: semantic Lucide symbols, neutral surfaces, urgency colours with text, 44px controls, light/dark, keyboard and responsive layouts. No new dependencies.

## Verification and rollback

Preserve deterministic services, household isolation, data and API contracts. Risks: stale route selection, lost edits, overflow, inaccessible controls, mislabelled dates, failed loads presented as empty. Keep existing regression assertions, adapt navigation, add route/task/keyboard/error journeys. Review actual screenshots when available; do not blindly regenerate visual baselines. BMAD adapted full track (native skills unavailable), separate adversarial self-review. Required validate-casa plus relevant browser checks, protected PR; verify production separately. Revert UI merge if necessary; no database change.

## Follow-up: everyday clarity (2026-12-21)

Owner feedback: monotonous monochrome interface, inconsistent sections, too many fields and unclear first actions. BMAD full-track follow-up, scoped to reversible presentation and interaction changes. Preserve five destinations, manual and Brain operations, existing validation, revisions and server contracts. Today shortcuts go to existing task, shopping and calendar views; retain overdue, due and shopping counts with text. Use one teal primary action and restrained area tints with named icons and contrast in both themes. Keep quick-add unchanged; tuck task and library filters into a common native disclosure with visible active state. Task and plan/asset creation starts with name only; optional fields remain mounted and available. Editing existing records starts with details open. No new dependencies or migration.

Acceptance: prior completion, reopening, search and linked-record journeys remain functional; secondary controls are closed by default, can be opened by keyboard or touch, and retain entered values on collapse. Unsaved-change confirmation and aria-current navigation remain intact. Required CI and visual comparison are separate; do not replace unreviewed screenshots. Roll back by reverting this UI-only squash commit.
