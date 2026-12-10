> Historical pre-production material. Do not follow migration/setup instructions here for the existing production project. Read `PRODUCTION-DEPLOYMENT.md` at the project root.

# Rashid Press — staging integration handover

Developed by M&D Technologies

**Status: staging schema installed and authenticated SQL smoke tests passed. Production release, real browser/API login and full build remain incomplete.**

## Actual connected Supabase operations

- Staging project: `nnyygqrxalgmpeeooykx` (`rashid-press-staging`).
- Production project: `ndalfuvyjckhktufvlng`. Read-only inspection only; 17 public tables, one existing auth user/profile and one business settings record. No production writes or new projects.
- Existing staging migrations 001, 002 and 009 retained. 009 was not reapplied.
- Staging baseline 003 and 004 installed successfully using existing production schema definitions (no production rows copied).
- `mnd_mutator_role_bootstrap`, 005, 006, 007, 008, 010, `mnd_managed_auth_uid_compatibility`, `mnd_seed_new_owner_defaults`: successful staging execution.
- PG17 bootstrap uses `createrole_self_grant = 'set'` rather than an ADMIN self-grant. Restricted helper: NOLOGIN, NOINHERIT, NOBYPASSRLS.
- First transactional workflow test failed at settings RPC with SQLSTATE 42501, permission denied for managed auth schema; transaction rolled back (zero staging Auth users/profiles). Managed postgres does not have authority to grant the helper access to that schema. A private, restricted invoker helper reproducing the actual auth.uid() request-claim expression was installed; 16 mutation functions and 25 helper policies were updated to use it. Authenticated API table policies continue using auth.uid(). The subsequent temporary Auth test setup was blocked by the tool. Do not insert Auth users directly; use the dashboard's supported user creation flow.
- New profile seed trigger installed and enabled (12 services including Packing and Style, and 10 expense categories). Two real newly created QA owners were confirmed; one owner had all 12 default services and the smoke test successfully used seeded data.
- Live catalog check: 27/27 tables RLS-enabled; 18/18 required RPCs present and executable by authenticated; 0 required RPCs executable by anon; 0 anonymous-accessible business tables; 0 authenticated DELETE/TRUNCATE table grants. No unsafe postgres default ACL entries. Managed supabase_admin defaults left untouched.
- Security advisor still warns about 16 authenticated-callable SECURITY DEFINER functions; these are intentionally restricted helper-owned mutation RPCs, not unrestricted postgres functions. The connected two-owner SQL smoke test passed its owner-isolation checks; these intentional restricted-helper functions remain an advisor warning.
- PostgREST schema reload notified. Actual browser requests and PGRST202/PGRST205 absence not yet verified.

## Verified calculations

Live staging `public.simple_bill_total` after all migrations: grand total **218056.00**, subtotals **67172, 55256, 63096, 32532**. This is an actual database calculation, not a successful saved-bill test.

Local strict TypeScript compilation of money/salary/simple-bill modules passed. Five Node assertions passed: all four subtotals, grand total, salary partial-payment balance, salary overpayment rejection, negative quantity rejection. The full project test/build could not be run because package dependencies are unavailable in the local cache. The prior package's validation is historical only.

## Source package

Original frontend and branding retained. Migrations 001–004 and 009 preserved. Migrations 005–008 and 010 corrected for PG17 and the managed Auth schema. Payment-credit ledger double counting corrected; retry locks added for payment/expense writes. The actual staging deployment used equivalent compact SQL and baseline schema definitions, not a byte-for-byte run of these corrected source migrations. Do not treat this archive as an independently tested clean-install release.

Additional scripts: `supabase/mnd_mutator_role_bootstrap.sql`, `supabase/managed_auth_uid_compatibility.sql`, `supabase/mnd_seed_new_owner_defaults.sql`, `supabase/verify_managed_auth_compatibility.sql`, and updated `supabase/staging_smoke_test.sql`. The bootstrap and managed compatibility scripts document already-applied staging fixes. Do NOT replay them or migration 009 against current staging. The profile seed script is already installed in staging and is intended as a one-time post-010 patch for a new installation.

## 2026-12-10 PKT: actual authenticated staging execution

Two confirmed dedicated staging Auth users were retrieved (UUIDs only). The staging smoke test ran in a rollback transaction with the authenticated SQL role and the actual user IDs in request claims. PostgreSQL returned `PASS - all staging smoke assertions completed`. Covered settings and printer preferences, 12 seeded services, customer/brand associations and rates, daily entry, four-job Quick Bill save and summary (PKR 218056), voiding without stock/ledger changes, receiving 10 boriyan and using 2 (8 remaining), duplicate stock usage and negative-stock rejection, finalized invoice with partial payments and idempotent payment retries (188764 remaining), ledger reconciliation, employee and salary month creation, 5000 advance and 10000 payment against 30000 salary (15000 remaining), linked expenses, duplicate and overpayment rejection, expense reversal, and cross-owner reads and payment rejection. Read-only post-check found zero QA customers, bills, stock lots, payments, QA employees and QA expenses. An additional advance/credit SQL test passed: advance 300, invoice 1000, credit applied 200, credit remaining 100, invoice remaining 800, net ledger balance 700, cash receipt 300, repeat application did not double count. The broader optional cross-owner test was blocked by the connector's safety check and was not counted as passed.

Live security catalog: 27/27 public tables protected by RLS; 18/18 required RPCs executable by authenticated, 0 by anon; 0 business tables with anon access; 0 authenticated direct DELETE/TRUNCATE privileges. Restricted helper cannot log in, inherit, bypass RLS, create roles or act as superuser; anon/authenticated are not members. Security advisor warnings: 16 intentionally exposed authenticated SECURITY DEFINER mutation functions owned by the restricted role, and leaked password protection disabled. No browser login or real PostgREST session was tested. The full app build was not run: offline npm install returned ENOTCACHED. No migrations replayed in this run.

Production read-only check: 17 RLS tables, one auth user, one owner profile, one settings record, zero customers/lots/invoices/ledger rows, no migration history, no helper role and zero storage objects/buckets. No production writes. The Free Plan backup remains a required release gate. `PRODUCTION-RELEASE-GATE.md` and `scripts/backup-production.ps1` provide the supported export procedure and metadata verification; backup and restore have not been executed. Do not claim production is ready until backup, production integration, and browser/build acceptance are complete.
