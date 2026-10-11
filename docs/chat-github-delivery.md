# Casa: Chat-to-GitHub delivery

**Status (2026-10-11): migration staged, NOT cut over.** Casa is a **private** repository. GitHub connector read/write works from normal ChatGPT Chat. Existing [CI bootstrap PR #1](https://github.com/QuentinLachaud/Casa/pull/1) passes `validate-casa`, but the `main` branch is currently unprotected, repository auto-merge is disabled, and the Cloudflare **Workers Builds: casa** PR check failed. The existing BrainDrain Google Drive/Mac runner remains enabled until the acceptance criteria below are verified. Do not claim GitHub-only delivery is active yet.

## Desired route (after cutover)

1. User explicitly asks ChatGPT to implement a Casa change in **normal Chat**, not Work mode. Exploratory requests or reviews without implementation authority do not authorize code changes.
2. Read the latest `main`, relevant code and tests, `AGENTS.md`, `docs/product-design-brief.md` for product/UX tasks, and existing PRs. Preserve user data and project conventions.
3. Use the connected GitHub integration to create a dedicated feature branch `braindrain/<task>`, implement and add regression tests. **Never push directly to `main`.**
4. Open a pull request. GitHub Actions `.github/workflows/ci.yml` uses Node 22 and `npm ci`, running `npm run validate` as `validate-casa`: lint, format check, TypeScript typecheck, unit/worker/migration tests, and Vite production build. Inspect GitHub Actions and fix failed checks on the PR branch. The Playwright `npm run test:e2e` suite is **not currently part of the required CI check**; run/require it for relevant UX/auth/browser changes before merging until a reliable platform-independent E2E gate is added.
5. For **routine, non-destructive** PRs only, enable GitHub-native **squash auto-merge** only after verifying a live enforced `main` ruleset requiring PRs and `validate-casa`, with no bypass. Pending, failed or cancelled required checks must prevent merging; auto-merge support alone does not prove the branch is protected.
6. Keep PRs open for **explicit user approval** when involving D1 schema/data migrations, data loss/backfill, auth, household access control, security, secrets, Cloudflare production configuration, integrations with consequential external writes, destructive changes or other uncertain/high-risk work. Validation passing does not substitute for that approval.
7. A merged `main` commit triggers **Cloudflare Workers Builds** (not Cloudflare Pages). Verify the Workers build/deployment result and live Casa separately; do not infer release success from green GitHub CI. D1 migrations are **not** applied automatically by ordinary deploys and require review and explicit execution.
8. Report PR, CI, approval state, merge, deployment and any required external/manual steps distinctly. GitHub auto-merge can finish without an active chat session; ChatGPT does not automatically resume debugging failed CI after the turn ends.

## Required one-time cutover gates

- [x] GitHub connector has read and write access to `QuentinLachaud/Casa`.
- [x] `validate-casa` passed on Casa PR #1 (2026-10-09).
- [ ] **GitHub branch rules (owner handles account-level configuration).** Current connector ruleset lookup returned HTTP 403 while `main` was unprotected. Do not presume an account upgrade or visibility change is authorised or necessary; user will establish and verify the available ruleset configuration. Configure an **active** `main` ruleset: require pull request; required status `validate-casa` from GitHub Actions; require branch up to date; block deletion and force pushes; allow squash merging; no bypass; zero required human approvals in a single-owner repository.
- [ ] Enable **Allow auto-merge** in Casa repository Settings → General → Pull Requests and select squash as the standard merge method. Do not enable unattended auto-merge before confirming the ruleset.
- [ ] Resolve or disable broken Cloudflare non-production preview builds (see below).
- [ ] Merge PR #1 only when CI and protection are ready and Cloudflare deployment path is understood; review the PR as a CI + docs bootstrap.
- [ ] **Then and only then**, atomically cut over BrainDrain: set `repositories.casa.enabled=false` in `My Drive/BrainDrain/App & Repository Instructions/_System/brain_drain_config.json` (this disables the **local runner only**), add `delivery.mode=chat-to-github-pull-request` with `required_status_check=validate-casa` and Cloudflare Workers deployment; rename Casa's `Queued` to `Queued — DISABLED — GitHub-only` **after auditing its pending contents**; retain Casa `History`; update canonical `ChatGPT Operating Instructions` and ChatGPT Project Instructions. Do not disable the global listener, TakeHomeCalc or Spreadem. Archive or reconcile any outstanding queued Casa jobs rather than silently dropping them.
- [ ] Verify a small end-to-end Casa PR → required CI → native auto-merge → `main` → Cloudflare Workers production release. Once verified, mark this document Active.

## Cloudflare preview-build diagnosis (2026-10-11)

The broken build is isolated to the **Cloudflare non-production preview path**.

- PR #1 failed preview deployment with a `braindrain/...` branch.
- The same PR commit also failed on a new branch with no slash in its name.
- Unchanged production commit `6795c547` failed as a non-production build.
- That same commit succeeded on production on 2026-10-01.
- GitHub Actions `validate-casa` passed.

The source diff and branch naming are therefore **not** the cause.
The GitHub Cloudflare check supplies only failure status and build ID,
not the error log. Exact diagnosis requires authenticated Cloudflare logs.

A Workers Builds preview deployment defect is possible; for example,
[cloudflare/workers-sdk issue #15682](https://github.com/cloudflare/workers-sdk/issues/15682).
Do not apply its `WRANGLER_CI_MATCH_TAG` workaround without confirming
the actual error. The required GitHub merge gate should be `validate-casa`,
not the broken Cloudflare preview check.

If preview deployments are unnecessary, disable non-production builds
in Cloudflare Worker Settings → Build → Branch control. Keep production
`main` builds enabled and verify the production deploy after merge.

## Safety notes

- Preserve the repository's current visibility and account plan unless the owner explicitly requests a change.
- ChatGPT's **GitHub code delivery** is distinct from Casa's **in-app Casa Brain / MCP**, which have their own authenticated capability and household-authorization boundaries.
- GitHub CI may pass while Cloudflare Workers fails (observed on PR #1); these are different checks. Changes affecting Worker deployment and D1 deserve extra care.
- Do not add GitHub/Cloudflare tokens to the repository, PRs, Drive task files, CI logs or ChatGPT messages.
- Failed checks or protection gaps are blockers, not invitations to manually merge around required gates.
