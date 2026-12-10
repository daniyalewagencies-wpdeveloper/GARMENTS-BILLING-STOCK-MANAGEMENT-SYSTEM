> Historical pre-production material. Do not follow migration/setup instructions here for the existing production project. Read `PRODUCTION-DEPLOYMENT.md` at the project root.

# Rashid Press — production release gate
Developed by M&D Technologies

**Staging SQL smoke tests passed; production has not been migrated. This is a release candidate, not a fully deployed release.**

## 1. Preserve the production database

Production project `ndalfuvyjckhktufvlng`; staging `nnyygqrxalgmpeeooykx`. Production read-only inspection on 2026-12-10 PKT confirmed PostgreSQL 17, 17/17 RLS-enabled public tables, 1 auth user, 1 profile, 1 business settings row, no customers/stock/invoices/ledger rows, no storage buckets or objects, no recorded migration history and no `mnd_data_mutator` role. Do not rerun migrations 001–004, reset production, delete the owner, or copy staging QA data. Recheck counts at deployment time.

The free plan supports manual logical dumps, not automatic daily backups. The connected plugin has SQL/catalog access but no backup-export endpoint or direct database credential. The actual backup must be exported on a trusted machine with the production database password. Do not send that password to ChatGPT or put it in `.env.local` for this purpose.

### Windows instructions

1. Install Node.js 22+ and Docker Desktop, start Docker. The script uses `npx supabase` and does not need a global CLI installation. No paid plan or new cloud project is required.
2. In [production dashboard](https://supabase.com/dashboard/project/ndalfuvyjckhktufvlng), click **Connect**, choose **Session pooler** (5432), copy URI and replace the password placeholder with the URL-encoded database password. Do not reset password unless you genuinely need to and have checked any affected direct DB connections. Do not share the URI.
3. Extract this source ZIP. Open a PowerShell terminal in its root and run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-production.ps1
```

The policy option applies only to this process. The script prompts privately for the URI, validates the target project, calls Supabase's documented `db dump` commands for roles, schema and data, and checks nonempty output and COPY row counts for the existing owner/profile/settings. It emits `backup-evidence.json` containing only metadata, file sizes, SHA-256 hashes and row counts. The backup is stored in a timestamped folder in your user home directory, outside the source project. Do not commit or upload the SQL files; they contain private data and auth records. Keep a protected off-device copy. Stop on any error.

**This script has been prepared but has not been run against production. File checks are not a restore test.** Send only `backup-evidence.json` or its contents (not the dump files or credentials). If a dump fails, send the redacted error without the URI. If feasible, perform a restore rehearsal to a separate local Supabase stack (no new cloud project). Follow the official restore instructions, with an isolated local database URL and `ON_ERROR_STOP=1`; never point the restore at either existing remote project. Check the owner/profile/settings counts and required custom auth trigger on the rehearsal target. The database dump does not back up external storage files, external service settings, or API keys. No production storage objects were found during the connected check.

References: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore and https://supabase.com/kb/faqs/platform/free-plan-backups .

## 2. Production integration after backup verification

Do not run `supabase db push`: production's baseline objects exist but migration history is empty. Compare schema constraints, policies and functions against the current source before applying only missing or corrective changes. Apply PG17 restricted role bootstrap if absent and needed, 005, 006, 007, 008, 009 (missing in production only), 010, and new-owner seed trigger in dependency order. The corrected files incorporate managed Auth UID compatibility; do not blindly rerun separate compatibility patches. Confirm the 009 schema in production is absent immediately before execution. Preserve the existing auth trigger, owner, profile and settings. Verify the complete live schema/permissions after each committed migration and rerun the post-migration verification script. Never create a production QA owner merely to test the release. Coordinate a safe maintenance window, avoid concurrent business writes during the backup and deployment. A full byte-for-byte source migration run is not yet proven on a fresh database, so treat the SQL files as a candidate to be reconciled against the verified staging schema, not as a push-ready production history.

## 3. Application deployment and final acceptance

Use the existing app project and retain `.env.local` unchanged for production. For local staging browser tests, use a separate copy and a local env file with the staging URL and publishable key only. Sign in using the two already-created staging test accounts; do not expose passwords, service role or database URL. Verify save/reprint/PDF and A4/thermal print preview, dashboard and customer isolation through actual browser requests. From a clean project folder with network access, run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`. Only deploy after all pass and production database integration is verified. The connected run could not execute these dependency-based commands because the registry dependencies are unavailable in its offline cache (`ENOTCACHED`). Physical printer testing requires the client's printer.

Do not use or run `scripts/reset-owner-password.mjs` for normal deployment. Branding remains Developed by M&D Technologies.
