# Rashid Press — Garments Billing & Stock Management System

**Developed by M&D Technologies**

Production database integration completed on 2026-12-10. All 27 business tables and 18 required RPC signatures verified, and production rollback-only SQL functionality checks passed. The application must still pass the local build and real browser acceptance checklist before client handover.

## Start here

Read [PRODUCTION-DEPLOYMENT.md](PRODUCTION-DEPLOYMENT.md) for exact deployment and verification instructions. Keep the existing production `.env.local` private and unchanged. Do **not** run any SQL migrations again or use `supabase db push` against either existing project.

- Production: `ndalfuvyjckhktufvlng`
- Staging: `nnyygqrxalgmpeeooykx`
- Primary database release: `20261210012123` (`rashid_press_production_005_to_010_verified_release`)
- RLS event-trigger permission correction: `20261210012409` (`restrict_rls_event_trigger_execute`)

## Application

Next.js, TypeScript, Supabase Auth and PostgreSQL. Quick Bill is a calculation-only document workflow; stock, receivables, payments, expenses and the salary register are separate. Quick Bill does not post financial or stock transactions. Salary payments are counted once as expenses. Net recorded cash flow is not profit.

## Local commands (Node.js 22+ recommended)

```powershell
npm ci
npm test
npm run lint
npm run typecheck
npm run build
npm run dev
```

The current editing environment could not install dependencies: `npm ci --offline` failed with `ENOTCACHED`. Do not treat previous build results as current release validation.

## Documentation

- `PRODUCTION-DEPLOYMENT.md`: deployment, acceptance, recovery and security notes
- `DATABASE-INTEGRATION-STATUS.md`: actual connected execution and test evidence
- `supabase/verify_production_release.sql`: read-only database verification
- `supabase/production_corrections/restrict_rls_event_trigger_execute.sql`: already-applied production-only correction; retained for audit, not for rerunning
- `supabase/migrations/`: development migration sources, retained for reference; deployed production batch is recorded in remote migration history, not represented by individual local migration version numbers
- `docs/historical/`: superseded setup notes, retained for provenance

No credentials, Auth dumps, or production records are distributed in this ZIP. Do not run the password-reset utility for ordinary deployment.
