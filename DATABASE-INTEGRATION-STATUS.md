# Database integration status — 2026-12-10

Developed by M&D Technologies

## Live execution

Production `ndalfuvyjckhktufvlng`: baseline 17 tables retained. The atomic release executed the nine previously validated pending and compatibility statements in staging migration order: 009, restricted role bootstrap, 005, 006, 007, 008, 010, managed Auth UID compatibility, and new-owner defaults. Source statements were retrieved from recorded staging migration history; the production release is recorded under a single new migration ID. Existing production migrations 001–004 were not replayed; no new project, reset or Auth user creation occurred. A separate narrowly scoped permission correction revoked API EXECUTE on the existing RLS event-trigger function without disabling the automatic RLS trigger.

| Recorded production version | Name |
|---|---|
| 20261210012123 | rashid_press_production_005_to_010_verified_release |
| 20261210012409 | restrict_rls_event_trigger_execute |

The transaction compared fingerprints of the original Auth user record, Auth trigger and handler, profile, and existing business settings columns before commit. All assertions passed. All pre-existing empty business transaction tables were checked; only required default master data were seeded (12 services and 10 categories). Post-release checks independently confirmed one existing Auth user/profile/settings record, unchanged profile and settings modification timestamps, zero customer/stock/bill/invoice/payment/expense/employee/salary/ledger test records, and empty business document sequences. PostgreSQL's internal audit sequence can advance even when test inserts roll back.

## Staging and production acceptance

Staging two-owner SQL smoke test passed previously (27 tables, 18 RPCs, tested cross-owner read/payment isolation). A separate wider staging isolation test was blocked and is not counted as passed. No additional staging migrations were executed in the production-release session.

Production authenticated SQL dashboard queries (all six source queries including summary RPC): PASS. Owner profile/settings visible, 12 services and 10 expense categories, genuine zero financial totals. Production rollback-only workflow: PASS — Quick Bill save/re-read/void and summary, exact 218056 fixture, customer/brand/rate and daily entries, stock 10-2=8 with duplicate and negative-stock rejection, draft invoice/finalize, customer advance and partial payment idempotency, ledger reconciliation, employee registration, salary 30000-5000-10000=15000, overpayment rejection, expense creation/idempotency/reversal. First test failed because payment made after invoice finalization allocated automatically; corrected by recording advance before invoice creation; full rerun passed. No persistent QA data.

## Database security

- 27/27 expected RLS tables; 60 policies (35 authenticated owner policies and 25 restricted helper policies).
- 18/18 exact required RPC signatures callable by authenticated role and not anon.
- 26/26 intended tables readable by authenticated owner, with `document_sequences` internal-only.
- 0 anon-accessible business tables, 0 direct authenticated DELETE/TRUNCATE grants on business tables, 0 anonymous-executable public SECURITY DEFINER functions.
- 16 mutation functions owned by restricted `mnd_data_mutator` (NOLOGIN, NOINHERIT, NOBYPASSRLS, no API role membership); two bill calculation/summary functions are invoker functions.
- Remaining advisor warnings: authenticated-callable security-definer functions (16 intentional restricted mutations), anonymous access policy lint (27 tables; policy roles and effective anon grants checked), leaked-password protection disabled. Auth configuration unchanged. See https://supabase.com/docs/guides/database/database-linter and https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

## Backup and release limitations

Both JSON reports were reviewed; their checks matched and the verification JSON SHA-256 was independently matched (`E4FCCF2AC50B9F809249AE319811F59ADADCDAD4B309778CEFFDDF2E4FD72670`). They report 17 public and 27 Auth tables in the readable archives, RLS entries and role definitions. Raw archives remain with the owner, so no independent archive checksum or full restore test was performed. The release used an atomic transaction and preservation guards as the primary migration failure recovery. The offline archives are secondary recovery evidence, not a proven full restore.

Schema reload notifications were issued; SQL and source-reference checks passed. Real browser/Auth login, PostgREST authenticated HTTP requests, PDF output and printer tests remain unverified. Node.js 22.16.0 and npm 10.9.2 available; `npm ci --offline --no-audit --no-fund` failed with ENOTCACHED (eslint registry response missing). Full fresh test/lint/typecheck/build not completed. Original UI and M&D Technologies footer preserved; application source unchanged from the staging-tested candidate. Do not claim production frontend delivery until the local/browser checks pass.
