# Casa household planner — BMAD full-track delivery

Owner approved continuing the remaining roadmap together on 20 December 2026. Current base is 88aba666. The goal is a visibly useful shared household command centre, not a second isolated app. Use the existing household identity, people, rota, service and document registry; never store household data in Git.

## Slices and acceptance

- Tasks: household-scoped create, edit, assign to one person, optional date, complete/reopen/archive/restore; mine/all, overdue and completed views. A daily/weekly repeat has one active occurrence, carries overdue work forward, advances on completion and supports undo of the last repeat. No automatic external notifications.
- Today: Home surfaces due tasks, current rota and actionable entries, plus existing calendar and expiry/search. Schedule exceptions skip or hand over a dated occurrence without editing the weekly template; conflicts identify overlaps for the same person, including overnight rota blocks. This is a rota-only schedule, not a claim of free calendar availability.
- Shopping: quick capture, optional quantity and assignment, same completion and archive rules. No inventory guessing.
- Plans/assets: named life-event plans with dated target and linked tasks; assets with purchase/warranty dates, document link and maintenance tasks with optional recorded cost. Progress is derived from existing tasks, not duplicated. Archive, never silently delete linked items.
- Costs: annualise recorded mortgage (monthly assumption), council tax, insurance and services using explicit monthly/quarterly/annual frequency. Unknown cost/frequency excluded and labelled; estimates, not bank transactions or annual council tax liability. Monthly budget is a target for recorded recurring costs only. Compare replacement quote as a what-if, never change a contract automatically.
- Document vault: authenticated private attachment storage for PDF, PNG, JPEG and UTF-8 text (768 KiB per file, 20 MiB per household, one attachment per document). Store binary as bounded base64 in a separate D1 table; neither metadata listing nor Brain reads the payload. Forced attachment downloads, no-store and nosniff; explicit versioned removal, existing document deletion cascades. Plain text can be reviewed and copied into editable notes with filename provenance before the user saves. No automatic OCR/PDF extraction or malware scanning. Larger files should use private R2 in a separate migration.
- All manual planner operations use identical server schemas/services as assistant tools; list summaries bounded; no new MCP write exposure.

## Invariants and failure modes

Every read/write filters by authenticated household. Validate linked people, groups, and documents in that household. Parameterised SQL, bounded validated data, explicit version checks on updates to prevent stale edits/duplicate recurring completion. Dates use household calendar days rather than UTC date truncation; no claim that overlapping responsibilities are inherently wrong. Money stored as integer pence. New data stays in additive tables, foreign keys cascade household deletion, no changes to existing registry/rota semantics. No external writes, destructive delete or changes to auth.

Manual paths use compact labelled controls on Home and existing design primitives, clear loading, empty, retry, completion and error states. Reuse existing Casa Bar refresh. Record changes only after server success. BMAD adapted full-track, separate adversarial self-review and risk-based tests; no claim of independent native agents.

## Production migration gate

This PR contains migration 0004. Do not enable auto-merge. Verify CI and review before explicit merge approval. Apply the additive migration on the actual casa D1 production binding **before** merging code that consumes it, with a verified backup/time-travel recovery point and schema check. Existing app ignores the new tables, so migration can safely precede code. No automatic remote migration from build/PR, no secret/config changes. Rollback code by reverting the merge; keep new tables and records, never automatically drop them. If the migration fails, leave current production unchanged and investigate. Authenticated production smoke test and Cloudflare build verification are separate from CI.

## Deliberate initial limits

Single assignee per task; last recurrence completion can be undone, no full occurrence history; first 100 records per list with explicit truncation; simple named plans and asset maintenance, no external calendar rescheduling or push notifications. Large document storage and automatic PDF/image extraction remain separate work; the bounded vault supports manual verified text extraction only. Do not represent these limits as completed full roadmap.
