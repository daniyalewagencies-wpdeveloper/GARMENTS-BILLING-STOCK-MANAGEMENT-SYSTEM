> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Implementation Progress

Last updated: 2026-12-09

## Status Legend

- Completed: Implemented and verified.
- Pending: Not implemented.
- Unverified: Implemented but verification is blocked or incomplete.

## Overall

- Current focus: complete approved billing, payments, expenses, reporting and print workflows; owner login is confirmed working by the client.
- Overall status: Existing owner Auth identity and business data are preserved. No remote SQL or production deployment was performed in this task. Normal recovery still needs live email/callback verification.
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
| Owner login and password reset | Partially verified | Login email normalization, safe provider error mapping, password visibility controls, and a recovery-session-gated reset flow are implemented. Valid owner credentials and recovery email delivery require live verification. |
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

## Owner Authentication and Password Recovery Update

- Inspected the existing flow. The login action called `signInWithPassword` correctly but sent the email without trimming/case normalization and returned Supabase's raw error message. A genuine Auth rejection (`invalid_credentials`) occurs before dashboard/profile authorization; an application authorization failure happens after a successful Auth response. No owner password was available, and the sandbox could not reach the configured Supabase project, so the live error code and successful owner login could not be independently observed.
- The configured project URL is `ndalfuvyjckhktufvlng.supabase.co`; the configured key is an `sb_publishable_` public key. Its association cannot be decoded locally, and a network probe was blocked. Compare URL and publishable key in the same Supabase project's Connect/API Keys page if login still returns invalid credentials.
- Supabase configuration validation now accepts supported publishable keys and legacy JWT-format `anon` keys while rejecting elevated JWT roles.
- Login and recovery email addresses are trimmed and lowercased; password values are preserved. Provider errors are mapped to safe messages for bad credentials, network errors, rate limits, unconfirmed owner accounts, and password policy failures.
- Added accessible Eye/EyeOff controls to login, new-password, and confirmation fields. Passwords are hidden initially; the icon is a non-submit button and toggles visibility without replacing the input value.
- Recovery now uses a deployment-aware redirect origin, exchanges the Supabase PKCE callback code, restricts callback destinations, and sets a short-lived HttpOnly recovery capability cookie. The change-password route requires both a valid Supabase session and that recovery capability. Password updates require at least eight characters and matching confirmation, then sign out locally and redirect to a success notice on login.
- Added unit tests for email normalization, password validation, auth error mapping, and callback destination restrictions. Local Supabase dashboard settings, recovery email delivery, valid owner login, password update, logout, and mobile browser interaction remain unverified.
- Local verification after these changes: `npm test` (18 tests), `npm run lint`, `npm run typecheck`, and `npm run build` pass. The build includes all login, callback, reset, and protected dashboard routes.
- No Supabase database, owner records, or migration files were changed. Migration 005 was not executed.

## One-Time Owner Access Recovery Procedure

- Added `scripts/reset-owner-password.mjs`, a terminal-only procedure using `auth.admin.getUserById` and the official `auth.admin.updateUserById` method. It verifies the typed project ref, owner email, and existing Auth UUID before prompting for a masked password twice, then checks the returned identity.
- The script accepts only a Supabase secret key or legacy service-role key from the local, Git-ignored `.env.local`; it never prints, passes on the command line, or stores the password/key. A Git-ignored completion marker makes a successful run one-time. It calls no database APIs and changes no user identity or business data.
- The recovery callback now uses one `NextResponse` for PKCE session cookies and redirect, with private/no-store caching. Supabase SSR's cookie adapter writes exchanged session cookies directly to that response. Callback destinations stay restricted, and expired, reused, or cross-browser codes receive the recovery-link guidance.
- Root cause of current recovery lockout: repeated email requests reached Supabase Auth's email/IP limits. The built-in provider allows two Auth emails per project per hour; recovery links also use single-use PKCE codes, valid for five minutes, tied to the requesting browser's verifier. Do not keep requesting emails while the limit is active.
- The Admin API procedure was not run because no administrative key, owner ID/email confirmation, or new password was supplied. Normal mail recovery and owner login remain live-unverified.
- After callback and script changes, `npm test` (18 tests), lint, strict TypeScript, `node --check scripts/reset-owner-password.mjs`, and `git diff --check` pass. Production build is currently blocked before application compilation because this environment cannot fetch the existing Geist font from Google Fonts.
- No database records, RLS settings, or migrations were changed. Migration 005 was not executed.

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
- `npm run lint`, `npm run typecheck`, `npm test` (18 tests), `npm run build`, and `git diff --check` pass after the authentication changes.

## Database Security Follow-up

- The complete verification CSV confirms one Auth user, one owner profile, one business-settings row, all 17 tables with RLS enabled, no migration-history relation, authenticated `TRUNCATE` on all 17 tables, and authenticated `DELETE` on seven tables.
- Initial review treated immutable `supabase_admin` defaults as a blocker. Supabase guidance later established these are managed and apply only to objects that role creates; see the superseding ACL correction below.
- The user reports migration 005 failed because the verifier rejected `postgres` membership in `mnd_data_mutator`. The migration accepts the trusted current migration role, rejects unexpected members, revokes API-role membership, and verifies anon/authenticated cannot inherit or assume the helper role. It normalizes PostgreSQL 16 membership to ADMIN and SET TRUE with INHERIT FALSE, which is required for function-owner transfers; PostgreSQL 15 and earlier retain their supported ADMIN OPTION path.
- PostgreSQL 16+ newly created roles receive the creator membership automatically, after which the migration explicitly enables SET for the trusted migration role. Existing helper roles require the executing role to have ADMIN OPTION already; the migration does not attempt to seize or drop a role it cannot administer.
- The failed SQL Editor run's resulting catalog state is not yet verified. Do not assume the script fully rolled back; run the consolidated read-only preflight before retrying.
- Consolidated invoice grouping sums persisted daily-entry item amounts, not re-rounded grouped quantities, and checks that grouped totals equal source daily-entry subtotal totals.
- Historical invoice-entry links remain after cancellation while allowing re-billing: active draft/finalized links block reuse, cancelled-invoice links do not, and the per-item uniqueness constraint that prevented relinking is removed without deleting rows.
- Migration 005 routes stock and billing writes through owner-scoped RPCs, revokes direct stock/financial mutations and destructive privileges, preserves RLS, and requires strict privilege assertions.
- Daily-entry creation, invoice draft creation/duplication/consolidation, and daily-entry cancellation use atomic RPCs instead of direct table mutations. Invoice totals and daily-entry subtotals are computed using PostgreSQL `NUMERIC`.
- Migration 005 failed in SQL Editor once. Its commit/rollback fingerprint and helper membership still need the targeted `supabase/verify_migration_005_readiness.sql` check. Supabase-managed `supabase_admin` defaults are no longer a blocker.
- Existing `202612080004` contained a `finalize_invoice` update referencing a nonexistent `daily_entry_items.updated_at` column. The unapplied security migration replaces this function without that statement; production behavior remains unverified until the migration is applied and tested.
- Focused money tests, all 13 unit tests, lint, strict TypeScript, production build, and `git diff --check` pass after the current source edits. `psql` and live SQL Editor access are unavailable here; PostgreSQL execution, RPC authorization, and post-migration privileges remain unverified.
- No migration history was repaired because the Supabase CLI and SQL Editor database access are unavailable here. Do not reapply migrations `202612080001` through `202612080004`.

## Phase 4 Billing Arithmetic Update

- Daily-entry and direct-invoice form previews now calculate line amounts and totals with integer `BigInt` minor units rather than JavaScript floating-point totals.
- Form submissions preserve quantity/rate decimals as strings; server actions validate their decimal precision and pass exact strings into the atomic database RPCs.
- Print and PDF invoice rendering format monetary values and rates from their original decimal strings, avoiding `Number()` conversions on financial values.
- The Zara Boys fixture still passes exactly at Rs. 488,764. The repeated sub-cent rounding test verifies each source line is rounded before consolidation.
- The Zara Boys PKR 488,764 fixture and the Rashid Press four-bill PKR 218,056 statement are both covered by automated local acceptance tests. Live persistence and visual comparison to the Rashid Press reference remain unverified.

## Phase 4 Combined Statement and Invoice Update

- Combined statements now list finalized saved invoices only. The picker disables output when bills from multiple customers are selected.
- Print and PDF routes validate the full requested ID set, preserve the requested order, reject duplicate IDs, require finalized bills, and prevent mixed-customer statements. These routes only read saved invoice data; statement generation and reprinting do not call financial or stock mutation actions.
- Direct and consolidated invoice forms lock submission synchronously and disable save/print controls while saving, preventing accidental duplicate draft creation from repeated clicks.
- Added local acceptance coverage proving the four saved Rashid Press bill fixture totals Rs. 218,056, with rejection cases for duplicate, unavailable, draft, and mixed-customer selections.
- Individual invoice print and PDF now show both subtotal and grand total from persisted exact decimal values.
- Vitest now includes `.tsx` tests, and its runner-based config loader avoids an esbuild path access failure in this Windows workspace. The PDF acceptance test validates the generated document in memory without leaving an artifact in the project.
- Restored buildability of the pre-existing worktree by removing dangling syntax after the Settings page component and disambiguating the dashboard's computed expense total variable.
- This update is local source and fixture validation only. It does not verify live invoice retrieval, final printed output, physical printers, or the inaccessible reference Netlify page.

## Phases 5-8

Phases 2-6 local source code exists; live database behavior remains unverified where noted. No later phase beyond the approved continuation scope was started.

## Latest Completed Task

- Added the terminal-only, one-time Admin API owner password reset and repaired PKCE callback cookie handling.
- Added Auth email normalization and safe rate-limit messaging; preserved hidden password visibility controls and owner-only profile checks.
- Previous auth implementation was verified with 18 tests, lint and strict TypeScript. The external Google Fonts dependency has since been removed; see Continuation Update for the current successful production build.
- Supabase Admin reset and regular recovery were not run in this task. No database migrations were applied remotely. Phase 5–7 source implementation exists; live integration remains unverified.

## Blockers

- Supabase project URL and browser-safe key are configured locally.
- User reports an owner Auth account and all four manually applied migrations. Do not reapply or reset.
- Reconcile the NULL Supabase migration history using the supported migration-repair workflow after verifying live schema objects; Supabase CLI is unavailable here. The correct history repair command has not yet been run.
- Run the consolidated [supabase/verify_security_hardening_preflight.sql](./supabase/verify_security_hardening_preflight.sql) in SQL Editor once before any migration decision; review its schema, dashboard columns, function owners/grants, role membership, default ACL, migration history and data-integrity output. Do not retry 005 until its blockers are resolved.
- Public sign-up must be disabled in Supabase Authentication settings.
- Valid owner login/logout and business workflow tests need an authenticated session; do not request or store the owner's password.
- Supabase password-reset redirect URLs must include the local callback URL.

## Continuation Update — Billing, Finance, Reports and Printer Output

- Owner login was confirmed working by the client. Authentication was left unchanged in this task.
- Combined statements now load the saved `invoice_items` for each finalized invoice and render the Rashid Press layout: numbered job headings, Description / Calculation / Amount rows, per-bill totals and a grand total. Browser print and PDF export use the saved values. These are read-only paths and do not call billing, ledger, payment or stock mutations.
- Replaced the four-bill statement fixture with the reference line items and amounts: PKR 67,172 + 55,256 + 63,096 + 32,532 = PKR 218,056. The PDF test writes a generated local fixture to the operating-system temp directory (`rashid-press-four-bills-test.pdf`). The Zara Boys PKR 488,764 financial test remains present.
- Expense categories can now be renamed/deactivated through the existing owner-scoped RPC. Expense history supports date, category and status filters.
- Reports now show category totals and offer authenticated, owner-scoped Excel and PDF exports with date filters. Failed export data queries return an error response instead of an incomplete workbook/report.
- Dashboard and report totals show “Unavailable” for failed source queries; cash flow is explicitly payments minus active expenses, not profit.
- Removed the network-fetched Google font so local production builds do not depend on `fonts.googleapis.com`; the UI uses an installed system font stack.
- Added [DATABASE_DEPLOYMENT_CHECKLIST.md](./DATABASE_DEPLOYMENT_CHECKLIST.md) with the ordered migration inventory, current reported/live status, preflight gates and security blockers. No remote migration was executed and no production deployment occurred.
- Remaining live checks: confirm saved invoice rows and line items in the authorized project, real printer output / browser print dialog behavior, owner-scoped export retrieval, and all payment/expense RPC behavior in an isolated approved database. Migration 005 remains blocked; migrations 006–008 are local and unverified remotely.

## Final Database Integration Investigation — 2026-12-09

- Read the database checklist, progress/testing/security documents, implementation plan and project requirements. Updated stale phase-approval statements to match the current authorization through local phases 5–7.
- Traced dashboard selects to `invoices`/`daily_entries` (004), `stock_lots` (003), `payments` (006), and `expenses` (007). The selected columns match local migration definitions. Since 006/007 are unverified remotely, missing relations, missing columns/grants, RLS filtering and schema-cache delay remain possible. A zero-row REST schema probe could not connect; no exact live SQLSTATE was obtained and no remote data changed.
- Dashboard now shows each failed module's real Supabase code/message, preserves unavailable vs zero, and does not render chart data if its source queries fail. Payments/expenses actions already invalidate `/dashboard`, and request-time data means reloads query current records.
- Fixed verified dashboard/report arithmetic: draft/cancelled invoices are excluded from billed/outstanding/monthly totals. Added a shared exact-money dashboard metrics helper and staging-acceptance fixture for PKR 488,764 billed, PKR 188,764 remaining, PKR 300,000 payments, PKR 62,500 active expenses, PKR 237,500 recorded cash flow and 8/10 boriyan after use of 2.
- Reviewed pending migration compatibility. Migrations 006–008 now explicitly revoke API-role direct table/function writes, grant authenticated read-only table access, create owner-bound `mnd_data_mutator` policies, and transfer security-definer functions to that `NOLOGIN`/`NOBYPASSRLS` role. These pending migrations depend on successful 005; none was applied or PostgreSQL-executed.
- Expanded `supabase/verify_security_hardening_preflight.sql` as the one consolidated 001–008 read-only preflight and rewrote `DATABASE_DEPLOYMENT_CHECKLIST.md` with exact order, migration-history repair guidance and the 005 security blocker. No safe simplified 005 replacement was identified.
- Environment check: no isolated Supabase URL, CLI, `psql`, Docker, or browser automation is configured. The configured endpoint was not used for writes. The provided reference Netlify application was inaccessible from the browsing tool. The Next.js DevTools guide confirms the normal N indicator; no browser was available to inspect the client's actual Diagnostics/Insight count.
- Added [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md) staging e2e runbook. Live owner CRUD/RLS, balances, stock, expense writes, report retrieval, refresh, print-dialog cancellation/reprint, PDF visual layout and physical printers remain pending isolated staging/device tests.
- Local verification now passes: 20 automated tests, lint, strict TypeScript, production build and `git diff --check`. Production readiness is not established.

## Database Integration Follow-up — 2026-12-09

- Client reports authenticated dashboard failures `PGRST205` for `public.payments` and `public.expenses`. These relations are introduced by `202612080006_payments_and_ledger.sql` and `202612080007_expenses.sql`, respectively. They remain unverified remotely; missing migrations are most likely, with stale PostgREST schema cache possible only if catalog inspection confirms the relations exist.
- Reviewed SQL dependency chain 005 → 006 → 007 → 008. Found that 005 removes helper `CREATE` on `public`, while 006–008 transfer new functions to that helper. Updated each pending migration to grant `CREATE` only during ownership transfer and revoke before commit; added explicit transaction boundaries to 006–008.
- Hardened expense idempotency: retry with the same key returns the existing record only when all business fields match; changed payloads with the same key now error, preventing silent mismatched retry behavior.
- Added `supabase/verify_database_integration.sql`, one read-only JSON verification query for post-migration tables/columns, RLS, policies, effective API privileges, helper role, function ownership/security/execute grants and unsafe defaults. It has not been executed because no SQL Editor/CLI/PostgreSQL access is configured.
- `mnd_data_mutator` remains necessary for the current RLS-safe RPC design. The non-login helper owns `SECURITY DEFINER` mutation functions and is itself subject to owner-bound RLS; replacing it with `postgres` ownership bypasses RLS, while direct API DML weakens financial invariants. The helper `CREATE` grant is temporary for function ownership transfer.
- At that review point the 005 role state was unknown. The later targeted readiness query and managed-ACL correction supersede the unsafe-default remediation requirement.
- Updated the ordered integration checklist with PGRST205 diagnosis, exact pending migration sequence, post-migration query, administrator blockers and staging verification steps. No remote schema or records were changed. Actual payment/expense dashboard values and monthly charts remain live-unverified.
- Post-edit local verification: all 20 unit tests passed; lint, strict TypeScript, production build, and `git diff --check` passed. SQL files received static review only; no PostgreSQL parser/server was available, so database execution is still required in isolated staging.

## Supabase Managed Default-ACL Compatibility Correction — 2026-12-09

- Reviewed the client's latest attached `dashboard_query_columns` CSV. The expected columns for payments, expenses and expense categories are all absent; the existing 003/004 invoice, stock and daily-entry columns are present. This is consistent with migrations 006/007 being unapplied and the reported PGRST205 errors. The CSV does not include relation-existence flags or the 005 role/default-ACL diagnostic rows, so it cannot confirm 005's failed-run catalog state.
- Verified against Supabase's managed-role guidance that `postgres` cannot alter `supabase_admin` default privileges and those defaults apply only to objects created by that internal role. Therefore requiring Support to revoke them is not a viable solution and was an overbroad migration 005 assertion.
- Updated migration 005 to keep hardening `postgres` defaults and effective privileges while checking that application business tables are not owned by `supabase_admin`. It no longer tries to alter or fail on Supabase's immutable internal defaults. RLS, owner-scoped helper policies, RPC ownership, helper-role restrictions and financial controls are unchanged.
- Updated the post-migration query to report `postgres` defaults separately from managed `supabase_admin` defaults, and revised the database execution checklist. External Supabase Support is not required for this ACL incompatibility. The prior 005 attempt's resulting state, migration-role capability and helper membership still need one targeted catalog check before applying the corrected 005.
- The `mnd_data_mutator` architecture remains: broad `postgres`-owned security-definer functions bypass RLS, while API DML bypasses the RPC integrity checks. Keep the helper non-login/non-inheriting/non-bypass and owner-scoped.
- No Supabase project was changed. Migrations 005–008 remain unapplied/unverified remotely; stage and approve before execution.

## Migration 005 Readiness Follow-up — 2026-12-09

- Re-read the newly supplied CSV. It is still only the `dashboard_query_columns` result: payments/expenses/category fields are false; no helper role, membership, capability, migration-history, or table-owner result is present. It cannot by itself certify migration 005 readiness.
- Fixed an actual legacy PostgreSQL (<16) migration branch: a pre-existing hardened helper role now receives the current migration role's required ADMIN membership when that role has CREATEROLE, even if it is not a superuser. PostgreSQL 16+ still fails closed when an existing role's ADMIN membership cannot be granted safely.
- Added `supabase/verify_migration_005_readiness.sql`, a targeted read-only JSON check for current role capability, helper attributes/membership options, API membership, 001–004 RLS/table owners, 005 policy/function ownership fingerprints and migration-history notice. A failed 005 run is transaction-wrapped; use this fingerprint to confirm rollback/commit, and stop on mixed state.
- The migration is code-ready for isolated staging after the targeted readiness result passes, but the attached CSV omits the required live role and previous-run results; environment readiness therefore remains unconfirmed. No external Support request is needed for managed `supabase_admin` defaults. No remote SQL or records were changed.
- Updated the consolidated deployment plan with exact readiness expectations, per-migration order, verification totals, and rollback precautions. The helper architecture and M&D Technologies branding remain unchanged.

## Migration 005 Readiness Result — 2026-12-09

- Reviewed the attached `migration_005_readiness` JSON row. It reports PostgreSQL 17.0.12, `current_role=postgres`, `rolsuper=false`, `rolcreaterole=true`, and no migration-history relation.
- The `mnd_data_mutator` role does not exist; membership is empty. All 17 existing 001–004 business tables exist, are owned by `postgres`, have RLS enabled, and are not helper-owned.
- The 005 fingerprint is pre-migration: zero helper owner policies and zero listed security-definer functions owned by the helper. Authenticated still has 17 TRUNCATE grants and DML on the 10 restricted tables, which is the un-hardened state 005 is designed to remediate.
- This result confirms no committed 005 effects and is consistent with the previous failed, transaction-wrapped attempt rolling back. The explicit SQL Editor history relation is absent, so manual migration commits will not be reflected there.
- Migration 005 is ready for **isolated staging execution**: the PostgreSQL 17 role-membership branch is supported; `postgres` has CREATEROLE to create the missing helper; and table ownership/RLS preconditions pass. No production execution is authorized or performed.
- In staging only, run 005, then 006, 007, and 008 one file at a time in Supabase SQL Editor. Do not use `supabase db push` while migration history is absent, because it may treat 001–004 as pending. Verify 005's committed fingerprint before proceeding. No customer/auth/business records were changed.

## Calculation-first source handover (latest; supersedes earlier claims)
- Added independent migration 009 and owner-scoped Quick Bill pages, history, void, PDF and print layouts. Saved document totals are separate from legacy receivables, and creation/reprinting do not post ledger/stock/payment records.
- Seeded the ten client-required processing services and two reference-specific labels without overwriting prior rates. Added employee directory and monthly salary register (migration 010); linked salary payments to one existing expense record, and added printable slips.
- Corrected the observed PostgreSQL 17 `0LP01` self-ADMIN error in migration 005 using transaction-local `createrole_self_grant='set'`, preserved bootstrap ADMIN, and used separate SET-only membership for pre-existing helpers. Moved RPC grants before owner transfers; corrected helper ledger SELECT and unnecessary locks on immutable ledger/allocation rows. This is a source-level correction, not a successful hosted migration.
- Core exact calculation compilation and Node acceptance assertions passed; whole-project TS/TSX syntax transpilation passed. Full dependency install/build/lint/Vitest and PostgreSQL/physical-printer tests were blocked/unavailable in the editing environment. No remote DB writes, resets, or deployment occurred. Production readiness remains unverified. See START-HERE.md, LOCAL-VALIDATION.md and staging_smoke_test.sql.

## Production-integrated release installation and local validation — 2026-12-10

Developed by M&D Technologies.

- Installed `Rashid-Press-Production-Database-Integrated-Release.zip` (150 entries; SHA-256 `49CFDEFBC02FF5EFD506C6107CFD065C94578B8C6D5D17C650523401FD29F632`) over the existing project after creating a complete pre-release backup at `D:\RashidPressBackups\GARMENTS BILLING & STOCK MANAGEMENT SYSTEM-before-final-release-20261210-0633`. The backup contains 48,536 files, including `.git`, uncommitted work, `.env.local`, `.owner-password-reset.done`, `node_modules`, and `.next`.
- Extracted all 150 release files to a temporary directory and hash-compared every overlaid file. The package and lockfile match the existing dependency set; `node_modules` was reused. `.env.local`, the password-reset marker, Git HEAD, and pre-existing staging-only `supabase/staging_simple_billing_test.sql` were preserved. No old source file was deleted; only `.next` and generated `tsconfig.tsbuildinfo` caches were cleared.
- Fixed `npm run typecheck` to run the documented Next.js 16 `next typegen` before `tsc --noEmit`; route-aware `LayoutProps` are generated types and otherwise missing after a clean `.next` removal. No dependencies or lockfile changes were needed.
- Validation: `npm test` PASS (28 tests across 7 files); `npm run lint` PASS; `npm run typecheck` PASS; `npm run build` PASS (Next.js 16.5.1, 37 static pages generated). The unit PDF fixture test passed. `git diff --check` and final post-build status check are recorded in the final installation session.
- Local HTTP checks: `/login` returns 200 with sign-in form, Forgot Password, and M&D Technologies branding; unauthenticated `/dashboard` redirects to `/login`; reset pages return the expected unauthenticated response. `.env.local` still targets `ndalfuvyjckhktufvlng.supabase.co` and was not modified.
- The development server is running at `http://localhost:3000`.
- Authenticated owner login/logout, live dashboard data, staging write workflows, PDF download through authenticated routes, and browser/physical printer acceptance were not executed: the only local database configuration targets production, no staging credentials or browser automation are available, and production writes are prohibited. The local fixture PDF test is not a claim of browser or printer acceptance. No migrations, production records, or remote settings were changed.
## Post-release authentication connectivity incident — 2026-12-10

Developed by M&D Technologies.

- Reproduced the login form's network error in the running Next server action. The existing action maps a transport-level Supabase failure (status 0 / fetch failure) to the displayed generic connection message.
- Compared `src/app/actions/auth.ts`, `src/proxy.ts`, and `.env.local` against the full pre-release backup: hashes match exactly. The release did not change the working authentication implementation or credentials.
- Verified locally without printing secrets: configured host is `ndalfuvyjckhktufvlng.supabase.co`; DNS returned two addresses; TCP 443 connected; TLS validation succeeded; the configured `sb_publishable_` key was accepted by the production Supabase Auth settings endpoint (HTTP 200) from Node.js.
- Root cause: the dev server had been started inside the restricted Codex execution context, where a Node fetch to Supabase failed with `EACCES`. The Supabase service and project key were healthy. Stopped that process tree and restarted Next.js in a network-enabled local process. No authentication source/configuration changes, owner password reset, database changes, or migrations were needed.
- Runtime recheck: Node-to-Auth settings returned HTTP 200; localhost `/login` returned 200 with sign-in, Forgot Password, eye control, and M&D Technologies branding; unauthenticated dashboard redirected to `/login`.
- Regression verification after the incident: 28 tests passed, lint passed, typecheck passed, and production build completed with 37 static pages. Dev server remains available at `http://localhost:3000`.
- Limitation: owner credential sign-in/logout was not attempted or verified. Ask the owner to use the existing credential in the running local app; never send the password in chat. No production business data was written.