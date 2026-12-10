> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Security Review: Supabase Hardening Migration

## Scope and evidence

Reviewed the complete supplied verification results and `supabase/migrations/202612080005_security_hardening.sql`. Reported state: one Auth user, one owner profile, one business-settings row, all 17 required tables with RLS enabled, no migration-history relation, authenticated `TRUNCATE` on all 17 tables, authenticated `DELETE` on seven tables, and 72 default-ACL rows. The user also confirmed the SQL Editor `postgres` role can alter its own defaults but cannot alter `supabase_admin` defaults.

The reported default ACLs include unsafe global/public-schema grants for API roles under both creators. The failed SQL Editor run's resulting catalog state is unknown. No direct database access or PostgreSQL CLI is available here.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `supabase/migrations/202612080005_security_hardening.sql` | 20-105 | PostgreSQL 16 creator membership defaults to `SET FALSE`, which can block function-owner transfers. **Fixed in worktree:** set `ADMIN TRUE`, `SET TRUE`, `INHERIT FALSE`; pre-existing helper roles still require the current migration role to already hold ADMIN OPTION. | 10/10 |
| 2 | MEDIUM | `supabase/migrations/202612080005_security_hardening.sql` | Prior version rejected immutable Supabase-managed `supabase_admin` default ACLs. **Corrected:** the current migration hardens `postgres` defaults and rejects app tables owned by `supabase_admin`; its managed defaults are informational. | 9/10 |

## Remediation and operational status

- The migration retains the non-login, `NOINHERIT`, `NOBYPASSRLS` helper role; it rejects unexpected role members, revokes API-role membership, preserves owner-scoped RPC paths, and checks destructive effective privileges.
- PostgreSQL 16 membership is explicitly normalized to `ADMIN TRUE`, `SET TRUE`, and `INHERIT FALSE` for the trusted migration role. Existing roles are not dropped or blindly granted; lacking ADMIN OPTION produces a clear stop.
- PostgreSQL `postgres` defaults are hardened globally and for `public`. Supabase-managed `supabase_admin` defaults are left unchanged because project `postgres` cannot alter them; current migration guards the actual application tables instead.
- Migration `202612080005_security_hardening.sql` is not confirmed applied. Run `supabase/verify_migration_005_readiness.sql` once; do not retry if the 005 commit fingerprint is complete, and do not proceed on mixed state.
- The migration and preflight do not reset the database or delete business/authentication records. Do not reapply migrations `202612080001` through `202612080004`; migration-history repair remains separate.
- Live owner authentication, RLS enforcement, RPC authorization, stock operations, invoice calculations, and printer behavior remain unverified. Phase 5 has not started.

## Local validation

All 10 unit tests, lint, strict TypeScript, production build, and `git diff --check` pass. PostgreSQL execution and live Supabase verification were unavailable.

## Database Integration Review — 2026-12-09

- The dashboard uses owner-filtered `SELECT`s for `invoices`, `payments`, `expenses`, `stock_lots`, and `daily_entries`. The queried columns match the local migrations. Payments and expenses are defined only in local migrations 006 and 007, both unverified on the configured remote project; absent relations, column mismatches, missing grants, or stale PostgREST schema cache are all possible until the database error code is captured.
- A zero-row response can also be a valid RLS-filtered result. It must not be represented as an infrastructure error or assumed to mean the database has no records without an approved owner-scoped data check.
- A read-only REST presence probe (`limit=0`) could not connect from this workspace. No database records were read or changed. No isolated test Supabase URL, CLI, `psql`, Docker, or browser automation is configured, so live SQLSTATE, authenticated RLS behavior, and full e2e remain unverified.
- The dashboard now reports the failed module and Supabase error code/message to the authenticated owner, while preserving `Unavailable` and not substituting zero. Payment/expense and billing/stock mutations already revalidate `/dashboard`; the page uses request-time data, not a cache.
- Local migrations 006–008 were aligned with 005's RLS-bounded mutation role: explicit API-role table/function revokes, authenticated read-only table grants, helper-role owner policies and narrowly scoped DML grants, and `SECURITY DEFINER` function ownership by `mnd_data_mutator`. This depends on 005 having created/configured the role and was not PostgreSQL-executed.
- Simpler `postgres`-owned `SECURITY DEFINER` RPCs or broad authenticated DML were rejected as unsafe alternatives: a bypass-RLS function owner weakens the current defense model, and authenticated DML would permit direct financial/stock writes. No remote security migration has been applied.
- Remaining 005 checks are the prior run fingerprint, helper membership/capabilities, and business-table ownership. Managed `supabase_admin` defaults are no longer a blocker. See `DATABASE_DEPLOYMENT_CHECKLIST.md`.
- The installed Next.js 16 DevTools guide identifies the circular `N` badge as the normal development indicator. Its Diagnostics panel is the place to inspect Issues/Insights; it is not itself an application error. The protected dashboard's request-time work is wrapped in a Suspense boundary. No browser session was available to inspect the client's actual visible issue count, and the indicator was not hidden.
- Current local validation after these changes: 20 automated tests, lint, strict TypeScript, production build and whitespace checks pass. No remote migration, database write, Supabase reset, or production deployment occurred.

## Final Migration Compatibility Review — 2026-12-09

- Exact client error `PGRST205` means the PostgREST API schema cache cannot resolve the `payments` and `expenses` relations. It is consistent with unapplied local migrations 006/007; a stale cache should be considered only after catalog verification proves both physical tables and required grants/policies exist.
- Static review found migrations 006–008 transfer functions to `mnd_data_mutator`, but migration 005 revokes that role's schema `CREATE` grant. Added a temporary grant around each ownership-transfer set and revoke before commit. Added explicit transaction wrappers to 006–008 to avoid partially applied DDL when run as scripts.
- The expense RPC now validates every business field when an idempotency key is retried; a key reused with different content raises an error rather than returning the unrelated existing expense.
- The helper remains `NOLOGIN`, `NOINHERIT`, `NOBYPASSRLS`; its schema `CREATE` is temporary during migrations. API roles do not join the helper and receive no direct finance-table DML. A postgres-owned security-definer replacement would bypass RLS; direct authenticated DML would bypass mutation RPC rules.
- Added a single post-migration catalog/security query at `supabase/verify_database_integration.sql`. It is read-only but unexecuted; no PostgreSQL runner or remote SQL Editor is available in this workspace. It avoids returning owner-level financial aggregates from a privileged SQL Editor context.
- External administrator action is conditional: required only if the actual SQL error shows the migration role cannot administer the helper membership, or an application table is unexpectedly owned by `supabase_admin`.
- No remote migration, owner/business record, reset, RLS change, or production deployment occurred. Live dashboard totals, monthly chart, PostgREST cache, and cross-owner access remain unverified.

## Supabase Managed Role ACL Correction — 2026-12-09

- The attached latest CSV contains only the dashboard column-existence result. Payment, expense and expense-category columns are absent, while the 003/004 columns are present; this is consistent with 006/007 unapplied. It does not include relation-existence booleans or 005's role/default ACL status.
- Supabase's current managed-role guidance confirms `supabase_admin` defaults cannot be changed by project `postgres`, and those defaults affect only objects created by that internal role. The old blanket 005 assertion was incompatible with managed Supabase and falsely made Support intervention appear necessary.
- Corrected 005 locally: keep postgres default ACL hardening and effective API privilege checks; reject application business tables owned by `supabase_admin`; ignore its immutable managed defaults. RLS policies, owner checks, helper role, financial RPC ownership and API direct-write restrictions remain intact.
- No external administrator/Support action is required for `supabase_admin` defaults. A platform administrator is needed only if the SQL Editor migration role cannot create/administer the constrained helper membership, or if any app business table is unexpectedly owned by `supabase_admin`.
- Do not retry 005 until the prior failure state is checked once. The supplied CSV does not answer that check. Migrations 006–008 remain pending and must follow successful 005 in isolated staging.

## Migration 005 Role Readiness — 2026-12-09

- The latest attached CSV again contains only dashboard column checks; it does not contain helper role attributes/memberships or migration history. It cannot establish whether 005 committed or rolled back.
- Fixed the actual PostgreSQL <16 grant branch so an existing hardened helper role is granted to a `CREATEROLE` migration role with ADMIN OPTION, even when that migration role is not a superuser. PostgreSQL 16+ membership-option requirements remain explicit and fail closed if the role admin cannot grant them.
- Added `supabase/verify_migration_005_readiness.sql` to report migration commit fingerprints, role flags/memberships, table ownership and RLS, and history status without reading business records.
- Code is ready for isolated staging only after the targeted query confirms clean rollback/not-applied state and role prerequisites. No live SQL execution was available or performed.

## Latest source handover — supersedes earlier single ADMIN/SET membership assumptions
The live reported `0LP01` failed on the self-ADMIN grant. On PostgreSQL 16+ the creator's bootstrap membership supplies ADMIN; the supported `createrole_self_grant='set'` obtains SET access without granting ADMIN back to the creator. A separate non-inheriting SET grant is used only when a pre-existing helper needs it. Multiple grant records for the same trusted migration role are expected; no API-role membership is allowed. RPC execution privileges are granted before ownership transfers. The helper's table grants are limited to necessary reads/writes and row-level policies remain. `ledger_entries` read access is necessary for the existing immutable ledger lookups/conflict checks; row locks on immutable ledger and allocation rows were removed because the parent row is already locked. Migration 009 uses a separate invoker/RLS-only document table with a database-generated total, column-level insert and one-way void update. Migration 010 uses owner RLS and a helper-owned salary payment RPC to link one existing expense record atomically. Staging execution, owner-scoped checks and security review are still required; no hosted migration was applied in this handover. See START-HERE.md.
