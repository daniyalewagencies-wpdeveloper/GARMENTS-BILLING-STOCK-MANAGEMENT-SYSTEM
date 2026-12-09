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
- [!] Latest production build is blocked before app compilation because Google Fonts cannot be reached; earlier builds passed before this network restriction.
- [x] Dashboard request-time auth boundary added with `connection()` and existing Suspense fallback.
- [x] Source scan confirms no project-side `Date.now()`, `new Date()`, or `Date()` calls.
- [x] `/dashboard` redirects unauthenticated visitors to `/login`.
- [x] Invalid real-Supabase credentials are rejected.
- [!] Dashboard refresh after valid owner login remains unverified; owner credentials are not available to the assistant.
- [!] Logout after valid owner login remains unverified; do not share the owner's password.
- [x] Login and recovery email input normalize surrounding whitespace and email case; password values are passed unchanged.
- [x] Supabase configuration accepts publishable/anon public key formats and rejects elevated JWT key roles.
- [x] Owner login checks Supabase Auth first, then verifies a matching owner `profiles` row before granting application access.
- [!] Password visibility starts hidden and uses accessible Eye/EyeOff controls on login, new-password, and confirmation inputs; browser interaction still requires manual verification.
- [x] Unit tests cover minimum password length, confirmation mismatch, safe auth error mapping, recovery callback destination restrictions, and public-key role validation.
- [!] Correct owner credentials: no owner password is available; live successful login cannot be verified here.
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
- [ ] Run the expanded `supabase/verify_phases_1_to_4.sql` and confirm owner rows, policies, effective grants, default ACLs, and migration versions.
- [!] `202612080005_security_hardening.sql` is revised for PostgreSQL 16 role memberships, owner-checked RPCs, and postgres default ACL hardening; it fails closed if unsafe `supabase_admin` defaults remain. The failed run's final state, CREATEROLE, and membership options require the consolidated preflight; do not apply before reviewing results.
- [ ] Confirm the helper role is NOLOGIN/NOBYPASSRLS, owns no business tables, has no API-role members, and all mutation RPCs execute with RLS enforced.
- [ ] Confirm `anon` has no effective table privileges and authenticated has no direct stock/billing INSERT, UPDATE, DELETE, or TRUNCATE privileges.
- [ ] Confirm unsafe global/public-schema default table, sequence, and function privileges are removed for `anon`/`authenticated` under `postgres`.
- [!] `supabase_admin` default ACLs cannot be modified by the reported `postgres` role; remediate separately with an authorized role.
- [ ] Verify owner-scoped stock and billing workflows with an authenticated owner account.

## Payments (Phase 5)

- [ ] Centralized expense management (deferred; Phase 5 has not been approved).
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

- [ ] All navigation destinations are functional; no fake links.
- [ ] Required forms save real records and validate input.
- [ ] Mobile invoice entry works.
- [!] PDF visual layout and multi-page rendering require invoice fixture validation.
- [ ] Excel exports reflect applied filters.
- [ ] No critical runtime errors remain.
- [ ] Placeholder modules are not presented as complete.

## Current Local Verification

- [x] `npm test` - 18 tests pass, including owner-password policy and recovery destination tests.
- [x] `npm run lint` passes.
- [x] `npm run typecheck` passes.
- [!] `npm run build` is blocked at `next/font` because network access to `fonts.googleapis.com` is unavailable in this environment; the existing Geist font asset was not changed.
- [x] `git diff --check` passes.
