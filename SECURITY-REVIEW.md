# Security Review: Supabase Hardening Migration

## Scope and evidence

Reviewed the complete Supabase verification CSV and `supabase/migrations/202612080005_security_hardening.sql`. The CSV reports one Auth user, one owner profile, one business-settings row, 17 required tables with RLS enabled, no migration-history relation, effective authenticated `TRUNCATE` on all 17 tables, authenticated `DELETE` on seven tables, and 72 default-ACL rows.

The CSV's `public`-schema defaults include unsafe table privileges for `anon` and `authenticated` under creators `postgres` and `supabase_admin`, sequence privileges under `supabase_admin`, and function `EXECUTE` under `supabase_admin`.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | `supabase/migrations/202612080005_security_hardening.sql` | 237-253 (original) | An `anon` privilege assertion was nested inside `create_daily_entry` and referenced undeclared verification variables, preventing the migration from compiling. **Fixed:** moved the assertion into the final verification block. | 10/10 |
| 2 | 🟠 HIGH | `supabase/migrations/202612080005_security_hardening.sql` | 30-42, 894-908 (fix) | The migration did not harden the reported future-object default ACLs, leaving later public-schema objects subject to unsafe grants. **Fixed:** revoked API-role table/sequence/function defaults for `postgres` and `supabase_admin` and added a final catalog assertion. | 9/10 |

## Remediation and operational status

- The migration continues to revoke effective destructive privileges on existing business tables, retain required owner-scoped RPC operations, preserve RLS, and keep `mnd_data_mutator` non-login and `NOBYPASSRLS`.
- The changes define roles, policies, grants, and functions; they do not reset the database or delete existing business or authentication records.
- Migration `202612080005_security_hardening.sql` remains unapplied. No SQL was executed against Supabase during this review.
- Before applying, run the role-capability preflight in the task response. Execute the complete migration once in SQL Editor as a role permitted to alter defaults for both `postgres` and `supabase_admin`. If a privilege assertion fails, the transaction must not be considered applied.
- Afterward, run the supplied read-only verification query and test owner-authenticated master-data, stock, and billing workflows. Live RPC behavior remains unverified until those tests pass.
- Do not reapply migrations `202612080001` through `202612080004`. Manual SQL Editor execution does not reconcile migration history; handle that separately without replaying existing migrations.

## Local validation

ESLint, strict TypeScript, all 9 unit tests, production build, and whitespace checks passed after the migration edits. PostgreSQL execution and live Supabase verification were unavailable in this environment.
