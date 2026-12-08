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
- [!] Password reset callback exchanges the code and establishes a recovery session: live execution blocked by credentials.
- [x] Protected route redirects unauthenticated users when Supabase is configured.
- [!] Authenticated owner session persistence: requires owner account and applied migration.
- [!] Logout clears the protected session: requires valid owner login for end-to-end testing.
- [!] Public registration route is absent, but Supabase Auth sign-up must be disabled manually.
- [x] Sidebar works at desktop widths and collapses correctly.
- [x] Mobile login layout works at 360px with no horizontal overflow.
- [!] Desktop/mobile authenticated navigation drawer: authenticated shell is implemented; live session rendering remains blocked by credentials.
- [x] Developer branding appears in login, sidebar, and settings/about surfaces.
- [!] Foundation migration applies successfully: live REST checks confirm tables are still absent; run the SQL migration once in Supabase SQL Editor.
- [!] RLS blocks cross-owner and unauthenticated database access: policies and grants are prepared; live verification awaits migration application.
- [x] Service-role key is absent from browser code and `.env.example` values.
- [x] Lint passes.
- [x] Strict TypeScript passes.
- [x] Production build passes.
- [x] Dashboard request-time auth boundary added with `connection()` and existing Suspense fallback.
- [x] Source scan confirms no project-side `Date.now()`, `new Date()`, or `Date()` calls.
- [x] `/dashboard` redirects unauthenticated visitors to `/login`.
- [x] Invalid real-Supabase credentials are rejected.
- [!] Dashboard refresh after valid owner login remains blocked by owner provisioning and migration setup.
- [!] Logout after valid owner login remains blocked by owner provisioning and migration setup.

## Stock (Phase 3)

- [!] Receive 10 boriyan and verify 10 available: blocked; `stock_lots` and `stock_movements` do not exist.
- [!] Use 2 and verify 8 available: blocked by missing stock schema.
- [!] Use 3 and verify 5 available: blocked by missing stock schema.
- [!] Reject usage of 6: blocked by missing stock schema.
- [ ] Receiving and usage history remains accurate.
- [ ] Customers and lots remain independent.
- [ ] Concurrent usage cannot produce negative stock.

## Billing (Phase 4)

- [ ] Zara Boys six-row fixture totals Rs. 488,764.
- [ ] Direct invoice creation and finalization work.
- [ ] Consolidated invoice marks entries billed once.
- [ ] A daily entry cannot be billed twice.
- [ ] Service rate changes do not alter historical records.
- [ ] Different customer rates remain separate.
- [ ] Draft invoices do not affect ledger balance.

## Payments (Phase 5)

- [ ] Invoice Rs. 488,764 finalizes with the correct balance.
- [ ] Rs. 200,000 payment leaves Rs. 288,764.
- [ ] Rs. 100,000 payment leaves Rs. 188,764.
- [ ] Rs. 188,764 payment makes the invoice Paid.
- [ ] Advance payment is retained as customer credit.
- [ ] Payment allocation is not credited twice.
- [ ] Payment reversal updates financial records.

## Security

- [ ] Unauthenticated users cannot open dashboard pages.
- [ ] Supabase RLS rejects unauthorized database requests.
- [ ] Browser submissions cannot set trusted server totals.
- [ ] Secrets are not exposed.
- [ ] Users cannot access another owner's records.
- [!] Public registration is disabled only after the Supabase Email provider sign-up toggle is turned off and confirmed in Auth settings.

## Interface and Exports (Later Phases)

- [ ] All navigation destinations are functional; no fake links.
- [ ] Required forms save real records and validate input.
- [ ] Mobile invoice entry works.
- [ ] PDF totals match database totals.
- [ ] Multi-page PDF layout is stable.
- [ ] Excel exports reflect applied filters.
- [ ] No critical runtime errors remain.
- [ ] Placeholder modules are not presented as complete.
