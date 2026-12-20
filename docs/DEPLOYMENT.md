# Casa Cloudflare Deployment

Casa is repository-ready for Cloudflare Workers + D1. This checklist intentionally leaves the one-time Cloudflare/dashboard actions to the owner.

## AUTOMATED / ALREADY IN REPO

- React/TypeScript/Vite application and Cloudflare Worker entrypoint
- official Cloudflare Vite plugin
- `wrangler.jsonc` with Worker name, SPA assets and D1 binding declaration
- versioned D1 migrations in `migrations/`
- `npm run build`, `npm run deploy`, local/remote migration commands
- PWA manifest/service worker with `/api/*` and `/mcp` excluded from runtime caching
- `.env.example`; real secrets ignored by Git
- GitHub Actions validation on pushes/PRs

Casa's production D1 binding is already configured. Verify the current target before any production database operation. See [protected production D1 migrations](production-d1.md) for the GitHub approval-gated migration workflow.

## MANUAL ONE-TIME CLOUDFLARE SETUP

### 1. Create D1

In Cloudflare Dashboard, create a D1 database named `casa` (or create it with Wrangler if you prefer). Copy its generated database ID. Replace the placeholder `00000000-0000-0000-0000-000000000000` in `wrangler.jsonc` with that ID and commit/push the one-line change.

### 2. Connect GitHub to Workers Builds

In **Workers & Pages -> Create application -> Import a repository**, connect GitHub and select the private `QuentinLachaud/Casa` repository.

Use:

- production branch: `main`
- install command: `npm ci`
- build command: `npm run build`
- deploy command: `npx wrangler deploy`

Cloudflare Workers Builds will then build/deploy subsequent pushes to `main`; optional non-production branch builds can provide previews.

### 3. Configure Worker secrets / variables

Generate independent high-entropy secrets. Do not put these in Git.

Required:

- `BETTER_AUTH_SECRET` — at least 32 random bytes/characters
- `CASA_CONFIRMATION_SECRET` — independent HMAC secret for destructive Casa Bar confirmations
- `BETTER_AUTH_URL` — production origin, e.g. `https://casa.<your-domain>` or the assigned `workers.dev` origin
- `APP_ORIGIN` — same production browser origin

Google sign-in:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

AI (optional; Casa remains usable without it):

- `OPENAI_API_KEY`
- `OPENAI_MODEL` (default `gpt-5.6-luna`; a stale `gpt-6-luna` value is normalized to this supported default)
- `OPENAI_BASE_URL` only if overriding the normal OpenAI endpoint

Email:

- `EMAIL_PROVIDER` / `EMAIL_FROM` are reserved by the provider abstraction. Before relying on production verification/reset/invite delivery, implement/configure a transactional provider in `worker/email/provider.ts` and add its provider-specific secret(s).

### 4. Apply D1 migrations

After binding the real D1 database and before the first authenticated production use:

```bash
npm ci
npm run db:migrate:remote
```

Review Wrangler's target confirmation carefully. Migration state is tracked by D1.

### 5. Configure Google OAuth

Create/configure a Google OAuth web application. Add the production Better Auth callback URI:

```text
https://YOUR-CASA-ORIGIN/api/auth/callback/google
```

Also add the local callback if you want Google sign-in during local development:

```text
http://localhost:5173/api/auth/callback/google
```

Keep the client secret only in Worker secrets / local `.dev.vars`.

### 6. Production email before depending on email flows

Local email/password sign-in works without a provider. For production password resets, verification and emailed household invitations, wire a transactional `EmailProvider`, set its secrets, and test delivery. Until then, do not promise email reset/invite delivery to users.

### 7. Optional custom domain

Attach a custom domain in Worker settings. If the origin changes, update `BETTER_AUTH_URL`, `APP_ORIGIN`, Google OAuth redirect URIs and any external MCP client configuration.

### 8. First production smoke test

1. Open Casa in a private browser session.
2. Create an email/password account or use Google.
3. Create a household.
4. Add an unlinked Person.
5. Create an event tagged to multiple people; edit it; delete/undo it.
6. Refresh/deep-link and verify the PWA shell still loads.
7. If OpenAI is configured, use Casa Bar to create/read an event and verify a destructive request asks for confirmation.
8. Verify an unauthenticated `/api/session` and `/mcp` request is rejected.
9. Create a household invite and verify expiry/single-use behavior in the intended delivery mode.
10. Check Worker logs for structured errors without sensitive request payloads.

## Ongoing GitHub -> Cloudflare deployment

After Git integration is saved, a push to `main` triggers Workers Builds. Cloudflare runs the configured build followed by the deploy command and reports status back to GitHub. Database migrations are intentionally not run automatically on every app deploy. Follow [protected production D1 migrations](production-d1.md): merge schema-only PR, approve and verify migration workflow, then merge dependent code.

## Household registry and Google Calendar

The household registry persists structured home, council-tax, mortgage, insurance, service and document metadata in D1.
Document metadata is private household state. Binary document storage remains intentionally separate and must not be
made public or added to model context.

Google Calendar reuses the existing Better Auth Google account. The Google provider requests read-only calendar
access plus permission to create/update Casa-owned calendar events. Existing Google-authenticated users must sign in
again once after deployment so Google can grant the added scopes and issue an offline refresh token.

Required Google OAuth redirect URI remains Better Auth's Google callback under the configured BETTER_AUTH_URL.
The Calendar screen lets each authenticated user choose visible calendars and one writable target. Casa only creates
or updates provider events recorded in its own sync mapping; arbitrary existing Google events are read-only in Casa.

Council/local-authority fields are manual in this release. No brittle council scraping is performed; the data model
is ready for a later authoritative enrichment source with provenance.
