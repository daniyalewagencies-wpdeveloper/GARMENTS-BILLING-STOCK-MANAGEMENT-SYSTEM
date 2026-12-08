# Implementation Progress

Last updated: 2026-12-09

## Status Legend

- Completed: Implemented and verified.
- Pending: Not implemented.
- Unverified: Implemented but verification is blocked or incomplete.

## Overall

- Current focus: Phase 4 - database/security verification and billing completion
- Overall status: Supabase Auth is reachable and the REST API recognizes all 17 required tables. Anon reads are denied; owner-scoped records, SQL policies, migration history, and authenticated flows still need verification.
- Supabase credentials: Real browser-safe project URL and anon/publishable key are configured locally. `.env.local` is Git-ignored.

## Phase 1 - Foundation

| Item | Status | Notes |
|---|---|---|
| Workspace inspection | Completed | Workspace contained only `PROJECT_PROMPT.md`. |
| Documentation | Completed | Repository instructions, plan, schema, progress, testing checklist, and README created. |
| Next.js project initialization | Completed | Next.js 16 App Router scaffold with npm. |
| TypeScript strict configuration | Completed | Direct and production-build TypeScript checks pass. |
| Tailwind and shadcn/ui | Completed | Tailwind CSS and shadcn/ui initialized. |
| Responsive layout and navigation | Completed | Desktop sidebar and mobile drawer shell implemented. |
| Supabase browser/server integration | Completed | Browser/server clients connect to the configured Supabase project. Live project reachability and invalid-login rejection were verified. |
| Foundation SQL migrations | Partially verified | User reports the migrations were applied manually. REST endpoints recognize all foundation tables and deny anon reads; exact migration history and owner rows still require SQL Editor verification. |
| Owner login and password reset | Partially verified | Invalid credentials are rejected by real Supabase Auth. Password-reset UI successfully reaches Supabase and returns its generic success state. Valid owner login/logout require an owner account. |
| Protected application routes | Completed and tested | Browser `/dashboard` access redirected to `/login` while unauthenticated. |
| Row Level Security | Partially verified | All 17 REST table checks return HTTP 401 / SQLSTATE 42501 using the anon key. Owner-scoped policies and authenticated privileges require live catalog inspection. |
| Environment template | Completed | `.env.example` has placeholders; `.env.local` contains real browser-safe values and is excluded by `.gitignore`. |
| M&D Technologies branding | Completed | Login, sidebar, settings, and metadata include the exact developer credit. |
| Tests and production build | Completed | 9 unit tests, lint, strict TypeScript, and production build pass. Production dependency audit passes with 0 vulnerabilities. |
| Responsive browser verification | Completed | Login and no-credential protected-route behavior verified in the integrated browser; 360px width had no horizontal overflow. |
| Supabase migration live execution | Partially verified | User reports all four migrations were run in SQL Editor. Migration history is reported NULL and must be reconciled without reapplying SQL. |
| Live login, reset, logout, and RLS | Partially verified | Auth health returns HTTP 200; anon table reads are denied. Valid owner login/logout, owner-row checks, and authenticated RLS remain unverified. |

## Dashboard Rendering Incident Resolution

- Root cause: Next 16 Cache Components prerendered the dashboard segment before Supabase Auth could validate a request/session. Supabase Auth internally evaluates `expires_at` against `Date.now()` in `@supabase/auth-js` when `getUser()` or session refresh runs. Although the authenticated component was inside `<Suspense>`, it lacked an explicit request-time boundary at the Server Component entry.
- Files modified: [src/app/(dashboard)/layout.tsx](./src/app/(dashboard)/layout.tsx) and [src/app/page.tsx](./src/app/page.tsx).
- Solution: Import and call `await connection()` from `next/server` inside the existing `Suspense`-protected authenticated components before creating the Supabase server client or calling `getUser()`.
- Authentication remains enforced by both Next.js Proxy and the server layout. No RLS, private caching, credentials, or authentication behavior was bypassed.
- Project source scan found no `Date.now()`, `new Date()`, or `Date()` calls. The time read originates in the Supabase Auth dependency and occurs while validating an authenticated session.
- Verified: production build passes and Next reports `/dashboard` as Partial Prerender with dynamic streamed authentication content. `/dashboard` unauthenticated redirect was browser-tested. Invalid real-Supabase credentials were rejected.
- Not yet verified: valid owner login, logout, refresh after real login, owner-scoped RLS, and migration history. Required REST relations now exist but authenticated verification needs an owner session or SQL Editor results.

## Final Phase 1 Audit

- Package scripts corrected for the ampersand-containing Windows workspace path.
- Placeholder Supabase values are treated as unconfigured and do not attempt network access.
- `/dashboard`, `/settings`, and `/reset-password/update` are server/proxy protected when configuration is available.
- Password reset now includes callback exchange and password-update routes.
- Public registration route is absent.
- Supabase service-role credentials are absent from source and environment templates.
- Foundation migration includes profiles, business settings, sequences, audit logs, RLS policies, auth-user provisioning, updated-at triggers, and indexes.
- Live owner profile/settings, migration-history repair, authenticated API grants, login/logout, and cross-owner RLS tests remain unverified. The owner Auth account is reported as already provisioned.

## Phase 2-3 Verification Blocker

- Phase 2 master-data and Phase 3 stock source implementations are present in the worktree.
- Current read-only checks reach Auth (`HTTP 200`) and all 17 required table REST endpoints (`HTTP 401`, SQLSTATE `42501` for the anon role), confirming the API recognizes the tables while denying anon access.
- The user reports all four migrations were manually executed, but the migration history is NULL. Do not reapply those migrations; reconcile history only after SQL catalog verification.
- Supabase CLI and an authenticated owner session are not available in this workspace. Owner rows, policy definitions, effective grants, stock transactions, and Phase 2-3 acceptance checks remain unverified.

## Phase 2-4 Implementation Status

- Phase 2 source implementation: Added customer, brand, association, service, and customer-rate migrations, server actions, and responsive pages.
- Phase 3 source implementation: Added stock lot/movement migrations, atomic receiving/usage RPC functions, overview, receiving, usage, lot, and history pages.
- Phase 4 source implementation: Added daily entries, draft/finalized/cancelled invoices, invoice items, entry links, ledger posting/reversal hooks, direct and consolidated routes, PDF endpoint, and cancellation/duplication actions.
- Live database verification: Table/API presence is confirmed; migration versions, RLS policy definitions, owner data, and authenticated workflow behavior remain unverified.
- Live owner login/logout: Browser verification remains separate from database migration verification.
- PDF and browser print support are implemented: A4 and 58/80 mm receipt layouts, paper-size selection on direct/consolidated invoice forms, Save & Print, print controls for all layouts, and finalized-invoice PDF download links.
- Save & Print preserves the existing lifecycle: it saves a draft and prints it clearly marked as a draft.
- Lint, strict TypeScript, unit tests (9), and production build pass after the print changes.
- Native printer/browser verification remains blocked until a saved invoice can be tested in an authenticated session after the migrations are applied.

## Phase 4 Prerequisite Verification

- Read-only Supabase Auth health check returns HTTP 200.
- All 17 required table REST requests return HTTP 401 / SQLSTATE 42501 for the anon role, rather than a missing-relation response. This confirms relation recognition and anon denial, not authenticated owner access or exact RLS definitions.
- The user reports successful manual execution of all four migration files and a verification result containing 82 permission rows. The raw permission output and SQL catalog results are not available in this workspace.
- Remaining verification requires read-only SQL checks for profile/settings rows, RLS policies, effective table privileges/default ACLs, and migration history. Do not reapply existing migrations.
- Existing local application returns HTTP 307 to `/login` for unauthenticated `/dashboard`, `/dashboard/customers`, and `/dashboard/invoices` requests.
- `npm run lint`, `npm run typecheck`, `npm test` (10 tests), `npm run build`, and `git diff --check` pass after the current Phase 4 billing math changes.

## Database Security Follow-up

- The complete verification CSV confirms one Auth user, one owner profile, one business-settings row, all 17 tables with RLS enabled, no migration-history relation, authenticated `TRUNCATE` on all 17 tables, and authenticated `DELETE` on seven tables.
- The CSV's default-ACL rows identify unsafe global/public-schema defaults for `anon`/`authenticated` created by `postgres` and `supabase_admin`. The user's preflight confirms `postgres` can alter its own defaults but cannot alter `supabase_admin` defaults. Migration 005 hardens both global and public-schema defaults created by `postgres` and fails closed if unsafe `supabase_admin` defaults remain; it makes no unauthorized attempt to change that role. Remediation still requires a suitably authorized administrator.
- The user reports migration 005 failed because the verifier rejected `postgres` membership in `mnd_data_mutator`. The migration accepts the trusted current migration role, rejects unexpected members, revokes API-role membership, and verifies anon/authenticated cannot inherit or assume the helper role. It normalizes PostgreSQL 16 membership to ADMIN and SET TRUE with INHERIT FALSE, which is required for function-owner transfers; PostgreSQL 15 and earlier retain their supported ADMIN OPTION path.
- PostgreSQL 16+ newly created roles receive the creator membership automatically, after which the migration explicitly enables SET for the trusted migration role. Existing helper roles require the executing role to have ADMIN OPTION already; the migration does not attempt to seize or drop a role it cannot administer.
- The failed SQL Editor run's resulting catalog state is not yet verified. Do not assume the script fully rolled back; run the consolidated read-only preflight before retrying.
- Consolidated invoice grouping sums persisted daily-entry item amounts, not re-rounded grouped quantities, and checks that grouped totals equal source daily-entry subtotal totals.
- Historical invoice-entry links remain after cancellation while allowing re-billing: active draft/finalized links block reuse, cancelled-invoice links do not, and the per-item uniqueness constraint that prevented relinking is removed without deleting rows.
- Migration 005 routes stock and billing writes through owner-scoped RPCs, revokes direct stock/financial mutations and destructive privileges, preserves RLS, and requires strict privilege assertions.
- Daily-entry creation, invoice draft creation/duplication/consolidation, and daily-entry cancellation use atomic RPCs instead of direct table mutations. Invoice totals and daily-entry subtotals are computed using PostgreSQL `NUMERIC`.
- Migration 005 has failed in SQL Editor once. Its applied/rolled-back state is unknown pending the consolidated read-only preflight in [supabase/verify_security_hardening_preflight.sql](./supabase/verify_security_hardening_preflight.sql). The user's preflight confirms `postgres` can alter its own defaults; CREATEROLE, helper-role membership options, and object ownership/grants still need live confirmation. Unsafe `supabase_admin` defaults remain an execution blocker until remediated by an authorized role.
- Existing `202612080004` contained a `finalize_invoice` update referencing a nonexistent `daily_entry_items.updated_at` column. The unapplied security migration replaces this function without that statement; production behavior remains unverified until the migration is applied and tested.
- Focused money tests, all 10 unit tests, lint, strict TypeScript, production build, and `git diff --check` pass after the current source edits. `psql` and live SQL Editor access are unavailable here; PostgreSQL execution, RPC authorization, and post-migration privileges remain unverified.
- No migration history was repaired because the Supabase CLI and SQL Editor database access are unavailable here. Do not reapply migrations `202612080001` through `202612080004`.

## Phase 4 Billing Arithmetic Update

- Daily-entry and direct-invoice form previews now calculate line amounts and totals with integer `BigInt` minor units rather than JavaScript floating-point totals.
- Form submissions preserve quantity/rate decimals as strings; server actions validate their decimal precision and pass exact strings into the atomic database RPCs.
- Print and PDF invoice rendering format monetary values and rates from their original decimal strings, avoiding `Number()` conversions on financial values.
- The Zara Boys fixture still passes exactly at Rs. 488,764. The repeated sub-cent rounding test verifies each source line is rounded before consolidation.
- These are locally validated code changes only. They do not verify live persistence, PDF output against the Rashid Press reference, or the PKR 218,056 combined statement acceptance test.

## Phases 5-8

Phase 2-4 source code exists; live database behavior remains unverified. Phase 5 has not started and will not start without approval.

## Latest Completed Task

- Replaced client-side daily-entry and direct-invoice financial preview arithmetic with integer-minor-unit calculations.
- Preserved decimal input strings through Server Actions and rendered print/PDF totals without converting financial values to JavaScript `Number`.
- Full tests (10), lint, strict TypeScript, production build, and whitespace validation pass.
- Centralized expense management remains a required roadmap item and remains unimplemented; Phase 5 has not started.

## Blockers

- Supabase project URL and browser-safe key are configured locally.
- User reports an owner Auth account and all four manually applied migrations. Do not reapply or reset.
- Reconcile the NULL Supabase migration history using the supported migration-repair workflow after verifying live schema objects; Supabase CLI is unavailable here. The correct history repair command has not yet been run.
- Run [supabase/verify_security_hardening_preflight.sql](./supabase/verify_security_hardening_preflight.sql) in SQL Editor before any retry; review its single-row result for current role, helper membership options, function owners, RLS/policies, effective privileges, default ACLs, owner data, and billing integrity. Do not retry migration 005 until unsafe `supabase_admin` defaults and unexpected helper memberships are resolved.
- Public sign-up must be disabled in Supabase Authentication settings.
- Valid owner login/logout and business workflow tests need an authenticated session; do not request or store the owner's password.
- Supabase password-reset redirect URLs must include the local callback URL.
