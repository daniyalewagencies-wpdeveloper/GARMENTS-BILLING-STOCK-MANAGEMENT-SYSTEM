> Historical pre-production material. Do not follow migration/setup instructions here for the existing production project. Read `PRODUCTION-DEPLOYMENT.md` at the project root.

> **Staging integration status:** Read `DATABASE-INTEGRATION-STATUS.md` before deploying or rerunning any SQL. The staging schema is installed and the authenticated SQL smoke test passed; production release is gated on verified backup and final browser/build checks. See `PRODUCTION-RELEASE-GATE.md`.

# Garments Billing & Stock Management System

A production-oriented Next.js and Supabase system for garment checking, packing, stock/boriya tracking, billing, payments, customer ledgers, and reports.

**Developed by M&D Technologies**

## Current Implementation Status

Phase 2-4 source implementation is present. Current work is completing Phase 4 printing and resolving live migration verification; Supabase REST checks confirm the required tables are not yet present. Live billing/stock behavior is therefore unverified. Phase 5, including payments, ledger, and centralized expense management, has not started and requires separate approval.

## Requirements

- Node.js 20 or later
- npm
- A Supabase project for live authentication and database use

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Configure local values only:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-browser-safe-anon-key
   ```

4. For a new database, apply migrations in the Supabase SQL Editor in this exact order:

   1. `supabase/migrations/202612080001_foundation.sql`
   2. `supabase/migrations/202612080002_master_data.sql`
   3. `supabase/migrations/202612080003_stock_management.sql`
   4. `supabase/migrations/202612080004_billing_engine.sql`

   Run each file once and do not reset or recreate existing populated tables. If these migrations were already run manually, do not run them again; verify the live schema and reconcile the migration history first. Then run `supabase/verify_phases_1_to_4.sql`.

   `supabase/migrations/202612080005_security_hardening.sql` is an unapplied incremental security migration. It removes direct mutations from stock and billing tables, routes these operations through owner-checked RPCs owned by a non-login `NOBYPASSRLS` role, and removes unsafe `public`-schema defaults for `anon` and `authenticated` created by `postgres`. It does not attempt to alter `supabase_admin` defaults; if unsafe entries remain, it emits a warning for separate remediation by an authorized role. Apply from SQL Editor only as a role with `CREATEROLE` and permission to alter `postgres` defaults; migration assertions abort the transaction if its checks fail.

   Do not rerun the migration as a second custom migration. Supabase may execute it again as part of a local migration workflow only when the migration version is not already recorded.

   After the migration, run `supabase/verify_phase1.sql` in the SQL Editor. Confirm RLS is enabled, owner policies exist, `anon` has no table grants, and `authenticated` has only the intended table grants.

5. Provision exactly one owner securely through Supabase. Public registration is disabled.

   Recommended owner setup:
   - In Supabase, open Authentication, then URL Configuration.
   - Add `http://localhost:3000/auth/callback` for local password recovery callbacks and the production callback URL when deployed.
   - For local password recovery, set the Supabase Site URL to `http://localhost:3000`. In production, set it to the canonical `https://<your-domain>` and add `https://<your-domain>/auth/callback` to the redirect allow list. Add preview domains only if recovery links will be used from previews. `NEXT_PUBLIC_SITE_URL` can be set per deployment; the application also accepts `NEXT_PUBLIC_VERCEL_URL` when it is the active deployment host.
   - In Authentication → Email Templates, confirm the Password Recovery template uses Supabase's confirmation link (`{{ .ConfirmationURL }}`) so the PKCE code reaches `/auth/callback`.
   - Disable public sign-up in Authentication settings under Providers/Email.
   - Open Authentication, then Users.
   - Add the owner manually with email and a strong initial password.
   - Confirm the email account according to your Supabase email configuration.
   - Do not create additional public registration routes or enable public sign-up for this application.
   - Ensure the foundation migration has created `profiles` and the auth-user trigger.

6. Start development:

   ```bash
   npm run dev
   ```

## Important Credential Rules

- Never place the Supabase service-role key in `.env.local`, source code, or `NEXT_PUBLIC_*` variables.
- Never commit `.env.local`.
- The browser-safe anon key is not an administrator credential.
- Live database and authentication verification require real Supabase credentials.

## One-Time Local Owner Password Recovery

Use this procedure only to restore the existing owner's access when normal recovery is rate-limited or unavailable. It changes only the existing Supabase Auth user's password; it does not create a user or call database APIs.

1. In Supabase Dashboard, open the project whose URL is configured in `.env.local`. Confirm its project ref and open **Settings → API Keys**. Copy that project's `sb_secret_...` key (preferred) or legacy `service_role` key.
2. Open `.env.local` in a local editor and add `SUPABASE_SECRET_KEY=sb_secret_...`. Keep the value on this local server-side variable only; never prefix it with `NEXT_PUBLIC_`, paste it into a command, or commit the file. `.env.local` is ignored by Git.
3. In **Authentication → Users**, copy the existing owner's exact email and UUID. Do not create another user.
4. Open PowerShell in this project directory and run `node scripts/reset-owner-password.mjs`.
5. Type the project ref shown in the Supabase Dashboard, the existing owner's email and UUID, then the displayed `RESET <project-ref>/<user-id>` confirmation. The script fetches that user with the Auth Admin API and checks both identity fields before it accepts a password.
6. Enter and confirm the new password at the masked terminal prompts. The script calls `auth.admin.updateUserById` for that existing UUID and verifies the returned email and UUID. It does not print or save the password or key. A local ignored marker prevents a second successful execution.
7. Remove `SUPABASE_SECRET_KEY` from `.env.local` immediately, then sign in to the application using the existing owner email and new password. Never run this procedure with the Supabase server online or from a public endpoint; it is a local CLI script.

The script refuses a non-interactive terminal, an unexpected project URL/key format, a project-ref mismatch, or an email/UUID mismatch. It accepts the new Supabase secret key or legacy service-role key because both are authorized for the Auth Admin API. It uses no database operation, so business records and RLS configuration are untouched.

## Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run dev
```

Command availability expands as the project is implemented.

## Documentation

- `PROJECT_PROMPT.md`: Complete primary requirements
- `IMPLEMENTATION_PLAN.md`: Eight-phase plan and acceptance gates
- `DATABASE_SCHEMA.md`: Database architecture and RLS model
- `TESTING_CHECKLIST.md`: Phase and acceptance test status
- `PROGRESS.md`: Actual implementation status
- `.github/copilot-instructions.md`: Repository implementation rules

## Backup and Restore

For the supported Free Plan manual backup, see `PRODUCTION-RELEASE-GATE.md` and `scripts/backup-production.ps1`. Excel/CSV exports are not database backups.

## Scope Boundary

This release does not include payroll, employee roles, manufacturing ERP, individual garment barcodes, e-commerce, POS, supplier purchasing, profit/loss, automated WhatsApp delivery, payment gateways, or offline transaction synchronization.

## Latest Rashid Press delivery handover
Read [START-HERE.md](./START-HERE.md) first. Quick Bill is the calculation-only workflow requested by the client; employee salary recording is linked to centralized expenses. Do not replay old migrations or expose `.env.local`. Local calculation tests passed; authenticated staging PostgreSQL smoke tests also passed on 2026-12-10 PKT. Full dependency-based build, browser and physical printer checks remain pending. See LOCAL-VALIDATION.md and DATABASE-INTEGRATION-STATUS.md.
