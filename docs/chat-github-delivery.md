# Casa: Chat-to-GitHub delivery

**Status (2026-12-19): GitHub PR-only delivery active.** The owner explicitly confirmed public repository visibility. Casa's legacy Mac runner is disabled and its former queue is preserved as an archive. Main is protected by active ruleset `validate-casa` (ID 30012041); repository auto-merge and squash merging are enabled. Verify live protection and the required CI check on each PR. Do not expose household data or secrets. The first protected merge and production deployment remain to be verified.

## Required delivery route

1. User explicitly asks ChatGPT to implement a Casa change in **normal Chat**, not Work mode. Exploratory requests or reviews without implementation authority do not authorize code changes.
2. Read the latest `main`, relevant code and tests, `AGENTS.md`, `docs/product-design-brief.md` for product/UX tasks, and existing PRs. Preserve user data and project conventions.
3. Use the connected GitHub integration to create a dedicated feature branch `braindrain/<task>`, implement and add regression tests. **Never push directly to `main`.**
4. Open a pull request. GitHub Actions `.github/workflows/ci.yml` uses Node 22 and `npm ci`, running `npm run validate` as `validate-casa`: lint, format check, TypeScript typecheck, unit/worker/migration tests, and Vite production build. Inspect GitHub Actions and fix failed checks on the PR branch. The Playwright `npm run test:e2e` suite is **not currently part of the required CI check**; run/require it for relevant UX/auth/browser changes before merging until a reliable platform-independent E2E gate is added.
5. For **routine, non-destructive** PRs only, enable GitHub-native **squash auto-merge** only after verifying a live enforced `main` ruleset requiring PRs and `validate-casa`, with no bypass. Pending, failed or cancelled required checks must prevent merging; auto-merge support alone does not prove the branch is protected.
6. Keep PRs open for **explicit user approval** when involving D1 schema/data migrations, data loss/backfill, auth, household access control, security, secrets, Cloudflare production configuration, integrations with consequential external writes, destructive changes or other uncertain/high-risk work. Validation passing does not substitute for that approval.
7. A merged `main` commit triggers **Cloudflare Workers Builds** (not Cloudflare Pages). Verify the Workers build/deployment result and live Casa separately; do not infer release success from green GitHub CI. D1 migrations are **not** applied automatically by ordinary deploys and require review and explicit execution.
8. Report PR, CI, approval state, merge, deployment and any required external/manual steps distinctly. GitHub auto-merge can finish without an active chat session; ChatGPT does not automatically resume debugging failed CI after the turn ends.

## One-time activation gates

- [x] GitHub connector has read and write access to `QuentinLachaud/Casa`.
- [x] `validate-casa` passed on Casa PR #1 (2026-10-09).
- [x] Active `main` ruleset verified: require PRs, `validate-casa` from GitHub Actions (integration 15368), up-to-date branch, squash merge only, no deletion or force push, no bypass actors, zero required human approvals. Reverify before merging.
- [x] Repository **Allow auto-merge** and squash merging verified enabled. PR #1's auto-merge request returned an unspecified error; do not bypass protection.
- [ ] Resolve or disable broken Cloudflare non-production preview builds (see below).
- [ ] Verify the CI bootstrap merges through an eligible protected PR. Release 1 PR #2 includes PR #1's CI bootstrap until main contains it.
- [x] BrainDrain cutover authorised by the owner: `repositories.casa.enabled=false`, GitHub PR delivery configured, former Casa queue disabled, History preserved. The old Release 1 script is retained only as an unexecuted source/archive. Other repository routes are unchanged. Do not restart the Casa runner.
- [ ] Verify a small end-to-end Casa PR → required CI → native auto-merge → `main` → Cloudflare Workers production release. Once verified, mark protected auto-merge active.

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
