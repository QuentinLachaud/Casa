# Protected Casa D1 migrations

BMAD Full-track infrastructure change. Scope: automate reviewed schema migrations without a new paid service or any production database credentials in ChatGPT, repository source, PR jobs, or application code. The existing Casa Worker and D1 binding remain unchanged.

## One-time owner setup

1. Cloudflare API tokens: create a custom token called Casa production D1 migrations, permission Account / D1 / Edit, include only the account hosting Casa. Do not grant Workers, DNS, account administration, or global API key permissions. D1 Edit is account-scoped, not limited to a single database by the token itself.
2. GitHub Casa Settings / Environments: create **production-d1**. Set required reviewer to the repository owner. Allow self-review (single-owner repository); disallow administrator bypass. Choose Selected branches and tags, add only the Branch rule **main**, no tags.
3. In this environment only, add secret **CLOUDFLARE_D1_API_TOKEN**. Never add it as a repository-wide secret. Do not send the value through chat. Account and database identifiers are pinned in the workflow/guard and are not credentials.
4. Verify the environment rules before merging the bootstrap PR. Explicit owner approval is required for the schema-only PR, production deployment approval and subsequent dependent application PR. Do not bypass the existing main ruleset.

## Operation

Separate any new migration into its own schema-only PR. No application code that depends on the new schema in that PR; CI enforces this separation and immutable existing migration files. Use the normal protected main PR and required CI. Review SQL, including rollback/data implications, and merge only after explicit approval. The main push starts the production workflow (manual dispatch from main is available for retries). Approve only the expected reviewed main commit in the production-d1 deployment review. The job checks repository, protected main, exact account and database identity, migration ledger, local migration execution and a Time Travel checkpoint before remote application. It uses lockfile dependencies, pinned actions, read-only GitHub permissions, no checkout credentials and serialized runs. The Cloudflare token is passed only to the final migration step. The public log shows schema metadata and recovery bookmark, not household records or raw API responses.

Verify the exact workflow run succeeded and the required tables exist before updating and merging the dependent application PR. Do not use native auto-merge for migration-dependent releases. If validation or migration fails, stop dependent code deployment, diagnose the failure and retry only after review. No automatic restore or destructive rollback; preserve data. A Time Travel recovery point has limited retention (7 days on free D1); restoration could remove later writes and requires separate approval.

## First migration: household planner

Schema-only bootstrap includes the byte-identical migration 0004 from Casa PR #3 (five new tables and indexes, no existing rows modified). Main's current application does not consume the new tables. After this schema-only PR merges and the protected migration job succeeds, bring PR #3 up to date with main, resolve any conflicts, rerun full CI and obtain explicit approval for the feature merge. Verify the separate Cloudflare Workers production build and authenticated smoke test.

## Acceptance and verification

- PR CI rejects amended published migrations and mixed application/schema changes.
- Guard tests reject wrong target, unexpected/missing ledger entries and missing planner tables.
- Local migration execution on locked Wrangler and migration/integration tests remain mandatory; no production tokens in tests.
- Production workflow only from protected main, environment restricted to main, owner approval, no raw data in logs. Confirm owner configuration in GitHub before execution; connector cannot set or inspect environment secrets or approval rules.
- No production mutation until the approved job actually runs; an installed workflow does not imply a successful migration.

The infrastructure has no additional subscription requirement within Cloudflare and GitHub's applicable free quotas. Never migrate Casa to another backend simply for ChatGPT access.
