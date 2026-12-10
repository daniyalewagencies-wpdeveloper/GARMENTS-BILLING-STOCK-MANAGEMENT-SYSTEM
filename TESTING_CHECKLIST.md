> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Testing Checklist

## Status

- `[ ]` Pending
- `[x]` Passed
- `[!]` Blocked or unverified

## Phase 1 Foundation

- [x] Package scripts run from the ampersand-containing Windows workspace path.
- [x] App starts with no Supabase credentials in local mode.
- [x] App provides exact setup instructions when Supabase variables are missing.
- [x] Login rejects invalid credentials through real Supabase Auth.
- [x] Password reset UI reaches Supabase and displays the generic success state.
- [!] Password callback now exchanges PKCE codes and writes session cookies onto its redirect response; end-to-end recovery remains blocked by rate limits and live access.
- [x] Protected route redirects unauthenticated users when Supabase is configured.
- [!] Authenticated owner session persistence: requires owner account and applied migration.
- [!] Logout clears the protected session: requires valid owner login for end-to-end testing.
- [!] Public registration route is absent, but Supabase Auth sign-up must be disabled manually.
- [x] Sidebar works at desktop widths and collapses correctly.
- [x] Mobile login layout works at 360px with no horizontal overflow.
- [!] Desktop/mobile authenticated navigation drawer: authenticated shell is implemented; live session rendering remains blocked by credentials.
- [x] Developer branding appears in login, sidebar, and settings/about surfaces.
- [!] Foundation tables are recognized by REST, but profile/settings rows and migration versions need read-only SQL Editor confirmation.
- [x] Anon reads are denied for all 17 required table endpoints (HTTP 401 / SQLSTATE 42501).
- [!] Authenticated owner and cross-owner RLS behavior remains unverified without an owner session or SQL Editor results.
- [x] Service-role key is absent from browser code and `.env.example` values.
- [x] Lint passes.
- [x] Strict TypeScript passes.
- [x] Production build no longer depends on a Google Fonts network fetch; current `npm run build` passes.
- [x] Dashboard request-time auth boundary added with `connection()` and existing Suspense fallback.
- [x] Source scan confirms no project-side `Date.now()`, `new Date()`, or `Date()` calls.
- [x] `/dashboard` redirects unauthenticated visitors to `/login`.
- [x] Invalid real-Supabase credentials are rejected.
- [!] Dashboard refresh after valid owner login is reported successful by the client; detailed live database/module behavior still needs verification.
- [!] Logout after valid owner login remains unverified; do not share the owner's password.
- [x] Login and recovery email input normalize surrounding whitespace and email case; password values are passed unchanged.
- [x] Supabase configuration accepts publishable/anon public key formats and rejects elevated JWT key roles.
- [x] Owner login checks Supabase Auth first, then verifies a matching owner `profiles` row before granting application access.
- [!] Password visibility starts hidden and uses accessible Eye/EyeOff controls on login, new-password, and confirmation inputs; browser interaction still requires manual verification.
- [x] Unit tests cover minimum password length, confirmation mismatch, safe auth error mapping, recovery callback destination restrictions, and public-key role validation.
- [x] Owner login: client confirms the existing owner can now sign in. No password was requested or stored.
- [!] Supabase project URL and publishable-key pairing: URL identifies project `ndalfuvyjckhktufvlng` and key family is publishable, but network access was blocked and project pairing must be confirmed in the Supabase dashboard.
- [!] Password recovery request delivery, PKCE link exchange, expired-link handling, update, and new-password login require a live owner email/session.
- [x] Local Admin CLI verifies project ref, existing owner UUID/email, masked password confirmation, and one-time execution guard without using database APIs.
- [!] Local Admin API reset itself remains unexecuted until the owner supplies the server-only Supabase secret key locally and confirms the existing owner identity.
- [x] Recovery callback now writes PKCE session cookies onto its redirect response and uses no-store caching; hosted mail/callback behavior remains live-unverified.
- [!] Password update signs out locally and redirects to a success notice by implementation; live session revocation is unverified.
- [!] Mobile password toggle and runtime hydration behavior require browser interaction; production build passes without compile-time hydration warnings.

## Stock (Phase 3)

- [!] Receive 10 boriyan and verify 10 available: tables are present; authenticated owner workflow is not yet verified.
- [!] Use 2 and verify 8 available: requires authenticated owner workflow.
- [!] Use 3 and verify 5 available: requires authenticated owner workflow.
- [!] Reject usage of 6: requires authenticated owner workflow.
- [ ] Receiving and usage history remains accurate.
- [ ] Customers and lots remain independent.
- [ ] Concurrent usage cannot produce negative stock.

## Billing (Phase 4)

- [x] Zara Boys six-row fixture totals Rs. 488,764 exactly with integer-minor-unit calculations.
- [x] Half-paisa source rows are individually rounded before consolidation in a focused unit test.
- [!] Direct invoice creation and finalization route/actions are implemented; authenticated live persistence is unverified.
- [ ] Consolidated invoice marks entries billed once.
- [ ] A daily entry cannot be billed twice.
- [ ] Service rate changes do not alter historical records.
- [ ] Different customer rates remain separate.
- [ ] Draft invoices do not affect ledger balance.
- [x] Save & Print routes saved bills to the browser's native print dialog with A4, 58 mm, or 80 mm paper selection.
- [x] Existing finalized invoices expose print and PDF download entry points.
- [!] Native printer output and Save & Print remain unverified against a saved live invoice.
- [!] PDF financial formatting now uses exact decimal strings; visual comparison and PDF totals against a saved live invoice remain unverified.
- [x] Rashid Press four-bill fixture totals PKR 218,056 exactly; statement selection rejects duplicates, unavailable/draft bills, and mixed customers.
- [!] Rashid Press live combined statement still requires the real saved bills and authenticated database verification.

## Supabase Migrations (Phases 1-4)

- [x] Auth health endpoint returns HTTP 200; REST recognizes all 17 required relations and denies anon reads.
- [!] User reports migrations `202612080001` through `202612080004` were applied manually; migration history and SQL catalog details remain unverified. Do not reapply.
- [!] The supplied CSV is only the dashboard column result. Run the targeted `supabase/verify_migration_005_readiness.sql` once for helper membership, capabilities, table owners and the previous 005 commit fingerprint.
- [!] `202612080005_security_hardening.sql` hardens application-created (`postgres`) defaults and owner-checked RPCs. Supabase-managed `supabase_admin` defaults are immutable and no longer block it; failed-run state, CREATEROLE, helper membership options and business-table owners still need one targeted catalog check.
- [ ] Confirm the helper role is NOLOGIN/NOBYPASSRLS, owns no business tables, has no API-role members, and all mutation RPCs execute with RLS enforced.
- [ ] Confirm `anon` has no effective table privileges and authenticated has no direct stock/billing INSERT, UPDATE, DELETE, or TRUNCATE privileges.
- [ ] Confirm unsafe global/public-schema default table, sequence, and function privileges are removed for `anon`/`authenticated` under `postgres`.
- [x] Supabase-managed `supabase_admin` default ACLs are immutable and apply only to objects created by that role. The revised migration does not try to change them; it checks application table ownership and hardens `postgres` defaults.
- [ ] Verify owner-scoped stock and billing workflows with an authenticated owner account in isolated staging.

## Payments (Phase 5)

- [!] Centralized expense management UI/RPC source is implemented; live posting/reversal awaits migration 007 and isolated integration.
- [ ] Invoice Rs. 488,764 finalizes with the correct balance.
- [ ] Rs. 200,000 payment leaves Rs. 288,764.
- [ ] Rs. 100,000 payment leaves Rs. 188,764.
- [ ] Rs. 188,764 payment makes the invoice Paid.
- [ ] Advance payment is retained as customer credit.
- [ ] Payment allocation is not credited twice.
- [ ] Payment reversal updates financial records.

## Security

- [x] Unauthenticated requests to `/dashboard`, `/dashboard/customers`, and `/dashboard/invoices` redirect to `/login` (HTTP 307).
- [x] Supabase anon role is denied reads on all 17 required table endpoints.
- [!] Authenticated RLS, owner isolation, and effective grants remain unverified pending SQL Editor output.
- [!] Security migration is pending; direct owner DML on stock/billing tables is removed in source and replaced by owner-checked RPC calls, but live permissions and operations are not verified.
- [x] Billing input validation preserves decimal strings and rejects malformed/overprecision quantity and rate input through the server action.
- [x] Secrets are not exposed.
- [!] Users cannot access another owner's records: live authenticated RLS remains unverified.
- [!] Public registration is disabled only after the Supabase Email provider sign-up toggle is turned off and confirmed in Auth settings.

## Interface and Exports (Later Phases)

- [!] All navigation destinations are implemented; real persistence across every module still needs isolated live verification.
- [!] Forms validate locally; real transaction writes remain dependent on approved migrations and staging checks.
- [ ] Mobile invoice entry works.
- [!] PDF visual layout and multi-page rendering require invoice fixture validation.
- [x] Report Excel/PDF exports include the selected date range and use authenticated owner-scoped queries.
- [ ] No critical runtime errors remain.
- [ ] Placeholder modules are not presented as complete.

## Current Local Verification

- [x] `npm test` - 20 tests pass, including owner-password policy, recovery destinations, dashboard acceptance totals, and Rashid Press PDF generation.
- [x] `npm run lint` passes.
- [x] `npm run typecheck` passes.
- [x] `npm run build` passes without fetching remote fonts.
- [x] `git diff --check` passes.

## Continuation Task Verification

- [x] Rashid Press fixture now uses reference job rows and per-bill totals: PKR 67,172; 55,256; 63,096; 32,532; grand total PKR 218,056.
- [x] Combined statement PDF writes a generated fixture to the OS temp folder; statement code reads saved invoice items and is read-only.
- [x] Existing Zara Boys PKR 488,764 fixture remains in the automated suite.
- [x] Expense category edit/active toggle and date/category/status history filters use existing owner-scoped expense operations.
- [x] Report page offers date-filtered Excel/PDF exports; export handler requires the owner session and refuses to return an incomplete export if a source query fails.
- [x] Dashboard and reports label failed query values “Unavailable”; net recorded cash flow is payments minus active expenses, not profit.
- [x] Local font loading no longer requires Google Fonts network access.
- [!] Physical printer output, browser dialog cancellation/reprint, and A4/58/80 device configuration require manual testing on the target devices.
- [!] Live payment, credit, reversal, expense, export and cross-owner RLS behavior remain unverified; validate in an isolated approved Supabase environment after migrations are authorized.
- [!] Migration 005 and remote status of 006–008 remain unresolved/unverified; use [DATABASE_DEPLOYMENT_CHECKLIST.md](./DATABASE_DEPLOYMENT_CHECKLIST.md). No remote SQL was executed.

## Final Integration Verification — 2026-12-09

- [x] Dashboard query field names match the local 003/004/006/007 schemas. Payment and expense tables are introduced only in 006/007; both are unverified remotely.
- [x] Failed dashboard query sources now show the actual Supabase error code and message to the authenticated owner. A successful empty query is rendered as a real zero; failed sources remain “Unavailable.”
- [x] Payment and expense actions revalidate `/dashboard`; dashboard data is fetched at request time, so refreshed views query current rows after successful actions.
- [x] Dashboard financial totals now share an exact-money helper. Acceptance fixture verifies PKR 488,764 billed, PKR 188,764 remaining after PKR 300,000 payments, PKR 62,500 active expenses, PKR 237,500 net recorded cash flow, and 8 boriyan remaining from 10 received/2 used.
- [x] Current report: no isolated Supabase/test URL, Supabase CLI, PostgreSQL client, Docker, or browser automation exists in the workspace. A read-only zero-row REST schema probe failed to connect; no production data was read or changed.
- [!] Live error SQLSTATE, Auth logout, CRUD/RLS, payment/expense RPC, actual balance/stock changes, exports, dashboard refresh against saved rows, duplicate posting behavior, and customer ledger end-to-end remain pending until an isolated project is configured and 005–008 are approved/applied there.
- [!] Browser visual review of A4/58/80 output and Next.js Diagnostics counts was not possible without a browser session. Existing invoice UI offers the three standard print layouts; the normal Next `N` dev badge remains enabled and was not hidden. Physical printer tests remain separate.

## Isolated End-to-End Runbook (Pending Test Project)

Do not run this using the client's production project or production records. First configure a separate Supabase staging project/branch, complete the consolidated schema/security preflight, and obtain approval for staging migrations. Use synthetic staging customers and invoices only.

1. Sign in with the existing staging owner, open Customers/Brands/Services, create a test customer/brand and customer-specific rate overrides, refresh, and verify the saved values. Sign out and confirm `/dashboard` returns to `/login`; sign back in.
2. Receive 10 boriyan into a staging lot; record usage of 2; verify 8 remain. Attempt 9 additional usage and verify rejection, with no stock or audit double-post.
3. Create daily entry jobs and a multi-line direct invoice. Verify quantity × saved customer rate, then produce the Zara Boys fixture at PKR 488,764. Finalize once; verify a second billing attempt is rejected and draft amounts do not affect ledger/outstanding.
4. Save the four Rashid Press jobs from the reference image and generate a statement. Verify job sections/totals 67,172 + 55,256 + 63,096 + 32,532 = PKR 218,056. Capture payment/ledger/stock row counts, generate and reprint the statement, and confirm all counts and balances are unchanged.
5. Record PKR 200,000 and PKR 100,000 on the Zara invoice; verify PKR 188,764 outstanding. Record the final PKR 188,764 in staging and verify Paid/zero balance. Also test unallocated customer advances, credit application, reversals, and customer ledger reconciliation.
6. Record PKR 62,500 in an active expense category, filter history by date/category/status, reverse a separate staging expense, and verify receivables and stock do not change. Dashboard/report totals should show payments PKR 300,000, expenses PKR 62,500, and net recorded cash flow PKR 237,500 for the matching period.
7. Refresh the dashboard after each payment/expense and verify values reflect saved rows. Export Excel/PDF with a date filter and compare to report rows. Update business settings and A4/58/80 printer preferences.
8. Open an invoice's print view, use Save & Print, cancel the browser dialog once, then print/reprint it in A4, 58 mm and 80 mm modes. The invoice must remain saved once; compare software layout, pagination, clipping and totals to the screen/PDF. Test each physical printer separately after software output passes.
9. Confirm a second test owner cannot see or mutate the first staging owner's data, RLS remains enabled, direct financial/stock DML is denied, and no statement/reprint creates duplicate ledger, payment or stock rows.

## Final Database Integration Review — 2026-12-09

- [x] Client reports exact PostgREST `PGRST205` for `public.payments` and `public.expenses`; those tables are introduced only by migrations 006 and 007. Most likely the migrations are not applied. A stale API schema cache remains possible only if SQL catalog checks confirm both relations exist.
- [x] Reviewed dependency order and local SQL for 005–008. Migrations 006–008 now have explicit transaction boundaries, temporary helper-role `CREATE` grants only around function ownership transfers, and a revocation before commit. Expense idempotency rejects reuse of a key with different content.
- [x] Added one post-migration read-only JSON verification query at `supabase/verify_database_integration.sql`; it checks tables, dashboard columns, RLS/policies, effective privileges, helper-role security, RPC ownership/execute grants and unsafe defaults.
- [!] No Supabase SQL Editor/CLI/PostgreSQL connection was available; the new verification query has not been executed and local migrations were not run against a PostgreSQL server.
- [x] After these SQL/documentation edits, `npm test` passed (20 tests), `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- [x] The latest readiness output confirms no committed 005 effects, PostgreSQL 17.0.12, and `postgres` CREATEROLE; baseline RLS/table ownership checks pass. Migration 005 is ready for isolated staging, not production.
- [!] After approved staging rollout, run the post-migration query once, then verify actual owner-scoped payment/expense totals and monthly chart in the signed-in dashboard. Do not treat privileged SQL Editor aggregate totals as proof of an owner's RLS-scoped dashboard.
- [!] No remote migration, database record change, reset, production deployment, or security bypass was performed.
- [x] Latest targeted readiness result: PostgreSQL 17.0.12; current role `postgres` is non-superuser with CREATEROLE; helper role absent; all 17 baseline tables owned by `postgres` with RLS enabled; zero helper policy/function commit fingerprints. Prior 005 has no committed effects and is consistent with rollback.
- [x] Migration 005 prerequisites pass for isolated staging execution. PostgreSQL 17 role membership requires ADMIN TRUE, SET TRUE, INHERIT FALSE; the local migration provisions this from the reported CREATEROLE role.
- [!] Migration history table is absent. Apply only the explicitly selected SQL files manually in staging; do not run `supabase db push`, which could replay migrations 001–004.
- [x] Corrected the pre-PostgreSQL-16 005 membership branch to grant ADMIN membership when the current role has CREATEROLE, not only when it is superuser/new role creator.
- [x] Added targeted `supabase/verify_migration_005_readiness.sql` for migration rollback fingerprint, helper capabilities/membership, API role membership, table owner/RLS state, and migration history.
- [x] The attached CSV contains the targeted readiness row and meets the known 005 staging prerequisites. No remote migration has been run.

## Latest client acceptance scope
- [x] Local pure-code fixture: four Rashid Press jobs total PKR 218,056; exact per-job totals 67,172 / 55,256 / 63,096 / 32,532.
- [x] Local pure-code fixture: Zara Boys total PKR 488,764.
- [x] Local pure-code tests: invalid piece/rate validation, precise rounding, signed cash-flow formatting, salary partial payment/overpayment checks.
- [ ] Full updated project npm test / lint / typecheck / build (registry unavailable in editing environment).
- [ ] Apply and verify reviewed staging migrations only; verify 005 role grant and 006–010 dependencies.
- [ ] Run staging_smoke_test.sql with dedicated staging auth UUID; all temporary records rolled back.
- [ ] Quick Bill: multiple jobs, rate selection, owner isolation, save retry, no stock/ledger/payment posts, history, one-way void, PDF visual comparison, print cancellation/reprint.
- [ ] Employee directory, one monthly record per employee/month, deductions, partial payment, duplicate retry, overpayment rejection, expense linkage and reversal, salary slip.
- [ ] Actual A4/58/80 browser and physical printer tests.
- [ ] Live authentication recovery email and protected-route checks; final approved production deployment.

## Latest production-integrated source release — local validation 2026-12-10

Developed by M&D Technologies.

### Passed

- [x] Latest 150-file release ZIP integrity and structure verified; all extracted files matched the archive manifest and all 150 overlaid file hashes matched.
- [x] Complete pre-release backup created on D: and verified (48,536 files; includes `.git`, `.env.local`, owner-reset marker, dependencies, build cache and all pre-existing uncommitted files).
- [x] `.env.local`, `.owner-password-reset.done`, `.git` HEAD and `node_modules` preserved; `.env.local` host remains `ndalfuvyjckhktufvlng.supabase.co`.
- [x] `npm test`: 28 tests passed across 7 files; includes financial fixture and local PDF unit coverage.
- [x] `npm run lint` passed.
- [x] `npm run typecheck` passed after adding Next 16 route type generation to the script.
- [x] `npm run build` passed; 37 static pages generated.
- [x] Local HTTP: `/login` returned 200 and included branding/sign-in/Forgot Password; unauthenticated `/dashboard` redirected to `/login`.
- [x] Development server started at `http://localhost:3000`.

### Still requires authenticated staging or manual client acceptance

- [ ] Owner credential login and logout; credentials were not requested or handled by this session.
- [ ] Authenticated dashboard live metrics and live PostgREST error check.
- [ ] Staging-only bill saves, payment/ledger/expense writes, customer/stock/salary changes and duplicate-posting checks. The local `.env.local` points to production; no staging credentials were available, so no write workflow was run.
- [ ] Authenticated PDF download, browser print preview, A4/58/80 mm layout inspection and physical printer test. The unit fixture PDF test passed, but browser and printer output are not claimed.
- [ ] Excel exports, reports and printer settings in the authenticated UI.

No migrations, resets, production database writes, deployment, or authentication changes were performed. Keep staging write tests isolated and do not create sample transactions in production.
## Authentication connectivity follow-up — 2026-12-10

Developed by M&D Technologies.

- [x] Confirmed production host and browser-safe publishable key configuration without displaying values.
- [x] DNS/TCP/TLS and Node.js Supabase Auth settings request verified (HTTP 200; API key accepted).
- [x] Identified the displayed generic error as transport EACCES from the dev server running in a network-restricted execution context; current auth source and `.env.local` match the pre-release backup.
- [x] Restarted dev server in a network-enabled process; localhost login responds successfully and unauthenticated dashboard protection remains active.
- [x] Regression: 28 tests, lint, typecheck and production build passed.
- [ ] Owner credential login and logout remain a manual confirmation; no owner password was used or changed in this session.

No account, database record, migration, RLS policy or authentication configuration was modified.