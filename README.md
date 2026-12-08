# Garments Billing & Stock Management System

A production-oriented Next.js and Supabase system for garment checking, packing, stock/boriya tracking, billing, payments, customer ledgers, and reports.

**Developed by M&D Technologies**

## Current Implementation Status

Phase 1 - Foundation is in progress. Master data, stock, billing, payments, ledger, reports, and PDF/export features are intentionally not implemented until their assigned phases are reached.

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

4. In the Supabase SQL editor, open `supabase/migrations/202612080001_foundation.sql` and run it once. It creates the foundation tables, owner RLS policies, auth-user trigger, indexes, and authenticated API grants.

   Do not rerun the migration as a second custom migration. Supabase may execute it again as part of a local migration workflow only when the migration version is not already recorded.

   After the migration, run `supabase/verify_phase1.sql` in the SQL Editor. Confirm RLS is enabled, owner policies exist, `anon` has no table grants, and `authenticated` has only the intended table grants.

5. Provision exactly one owner securely through Supabase. Public registration is disabled.

   Recommended owner setup:
   - In Supabase, open Authentication, then URL Configuration.
   - Add `http://localhost:3000/auth/callback` for local password recovery callbacks and the production callback URL when deployed.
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

Database backup and restore instructions must be completed in Phase 8 using supported Supabase backup methods. Excel/CSV exports are not database backups.

## Scope Boundary

This release does not include payroll, employee roles, manufacturing ERP, individual garment barcodes, e-commerce, POS, supplier purchasing, profit/loss, automated WhatsApp delivery, payment gateways, or offline transaction synchronization.
