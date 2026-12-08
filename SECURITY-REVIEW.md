# Security Review: Supabase Hardening Migration

## Scope and evidence

Reviewed the complete supplied verification results and `supabase/migrations/202612080005_security_hardening.sql`. Reported state: one Auth user, one owner profile, one business-settings row, all 17 required tables with RLS enabled, no migration-history relation, authenticated `TRUNCATE` on all 17 tables, authenticated `DELETE` on seven tables, and 72 default-ACL rows. The user also confirmed the SQL Editor `postgres` role can alter its own defaults but cannot alter `supabase_admin` defaults.

The reported default ACLs include unsafe global/public-schema grants for API roles under both creators. The failed SQL Editor run's resulting catalog state is unknown. No direct database access or PostgreSQL CLI is available here.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `supabase/migrations/202612080005_security_hardening.sql` | 20-105 | PostgreSQL 16 creator membership defaults to `SET FALSE`, which can block function-owner transfers. **Fixed in worktree:** set `ADMIN TRUE`, `SET TRUE`, `INHERIT FALSE`; pre-existing helper roles still require the current migration role to already hold ADMIN OPTION. | 10/10 |
| 2 | 🟡 MEDIUM | `supabase/migrations/202612080005_security_hardening.sql` | 126-136, 1016-1036 | `postgres` cannot remediate unsafe `supabase_admin` default ACLs. **Fail-closed in worktree:** revoke `postgres` global/public defaults and abort if unsafe `supabase_admin` defaults remain. An authorized administrator must still remediate the latter. | 9/10 |

## Remediation and operational status

- The migration retains the non-login, `NOINHERIT`, `NOBYPASSRLS` helper role; it rejects unexpected role members, revokes API-role membership, preserves owner-scoped RPC paths, and checks destructive effective privileges.
- PostgreSQL 16 membership is explicitly normalized to `ADMIN TRUE`, `SET TRUE`, and `INHERIT FALSE` for the trusted migration role. Existing roles are not dropped or blindly granted; lacking ADMIN OPTION produces a clear stop.
- PostgreSQL `postgres` default ACLs are hardened globally and for `public`. Because the available role cannot alter `supabase_admin` defaults, migration 005 now raises an exception instead of reporting success while those unsafe defaults persist. No managed administrator privileges are changed.
- Migration `202612080005_security_hardening.sql` has not been successfully applied. Do not retry until `supabase/verify_security_hardening_preflight.sql` confirms the post-failure catalog state, the current role has `CREATEROLE`, existing helper membership is trusted and sufficient, and unsafe `supabase_admin` defaults have been remediated by an authorized role.
- The migration and preflight do not reset the database or delete business/authentication records. Do not reapply migrations `202612080001` through `202612080004`; migration-history repair remains separate.
- Live owner authentication, RLS enforcement, RPC authorization, stock operations, invoice calculations, and printer behavior remain unverified. Phase 5 has not started.

## Local validation

All 10 unit tests, lint, strict TypeScript, production build, and `git diff --check` pass. PostgreSQL execution and live Supabase verification were unavailable.
