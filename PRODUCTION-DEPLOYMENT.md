# Rashid Press — production deployment

**Developed by M&D Technologies**

**Database complete; application acceptance pending.** Do not run migration scripts again. The existing production project has already been upgraded and verified. This ZIP does not deploy the web application to a hosting service.

## 1. Preserve your existing project and credentials

1. Close the old development server (Ctrl+C). Keep your old VS Code project directory intact as a rollback copy. Extract this ZIP into a new folder, for example `Rashid-Press-Release`. Open that folder in VS Code.
2. Copy your existing `.env.local` privately from the old project to the new directory. Do not overwrite your original. Check that `NEXT_PUBLIC_SUPABASE_URL` is `https://ndalfuvyjckhktufvlng.supabase.co`, and that `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the browser-safe key for that same project. Keep the existing owner's login and password; no reset or new user is necessary. Never add database passwords, service-role or secret keys to public variables. Keep `.env.local` out of Git.
3. Keep the previous backup archives and verification JSON files in a protected permanent folder, not only Windows Temp. Do not include them in the source folder or send the Auth dump to others. Preserve checksums and an encrypted off-device copy.

## 2. Validate and start the app

In the VS Code PowerShell terminal in the extracted project, use Node.js 22 or compatible current Node.js version:

```powershell
node --version
npm --version
npm ci
npm test
npm run lint
npm run typecheck
npm run build
npm run dev
```

Stop and fix any errors before handing over to the client. Use `npm ci` with the existing lockfile; do not arbitrarily upgrade dependencies or regenerate the lockfile. If installation fails, keep the first real npm error. These full dependency-based commands were not proven by the connected release session (offline registry cache missing). Open `http://localhost:3000/login` and sign in with the existing owner account. If the old server used a different port, use the URL printed by Next.js. Verify that the protected dashboard opens and unauthenticated users are redirected to login.

## 3. Browser and printer acceptance

Use staging for test transactions (not production). In a separate copy of the app, set only its local Supabase URL/key to the existing staging project `nnyygqrxalgmpeeooykx`; sign in with an existing staging QA account. Do not copy staging data into production. For the production browser, verify login and empty dashboard, default services/categories, and existing settings without saving dummy business transactions.

- Quick Bill: enter the four-job fixture in `tests/fixtures/rashid-press-jobs.json`. Verify total PKR 218,056; save once, open history, reprint, save/download PDF. Confirm no duplicate bill, stock movement, payment or ledger record. Print A4; verify 58/80 mm preview with the corresponding printer-driver paper size and physical printer.
- Verify customers, brand association, service rates, stock receive/use (10 - 2 = 8), expenses, employee salary register (30000 - 5000 - 10000 = 15000), salary slip, partial payments and reports. Sign in with second staging account to check isolation in the browser.
- Check dashboard for PGRST202/PGRST205 errors; tables/functions exist and schema reload was sent. If an actual HTTP error persists, record the exact error code/message and confirm project URL and owner session. Do not hide errors by replacing them with zero. No production schema replay is needed.

## 4. Deploy to the existing hosting environment

After the above checks pass, deploy the extracted source using your existing hosting workflow. Build with `npm run build`; for a Node host, run `npm run start` with its supported process manager. For an existing Vercel deployment, push the validated source to its existing repository and deploy that same project; keep the existing production Supabase URL/key and configured canonical site URL. Do not create a new Supabase project or change Auth settings simply to deploy. Confirm login and dashboard on the real deployed URL, and maintain the existing allowed recovery callback URLs. Never deploy `node_modules`, `.env.local`, Auth backups or test credentials.

## 5. Read-only live database verification

Optional: in production SQL Editor run `supabase/verify_production_release.sql`. Expected: 27 RLS tables, 18 exact authenticated RPCs, 16 restricted mutation functions, zero anonymous table or function grants, and one existing owner profile. `supabase/verify_database_integration.sql` is also a detailed read-only verifier. Production release history contains versions `20261210012123` and `20261210012409`; do not run `supabase db push` or `migration repair` to align old filenames without a separate verified history reconciliation. The development migration files are retained; the actual applied production SQL is authoritative in `supabase_migrations.schema_migrations`.

## 6. Recovery, no paid upgrade required

The original pre-release manual PostgreSQL 17.12 logical archives were reported readable and role export complete. The verification report checksum was independently matched; no actual restore rehearsal was performed. The production migration transaction committed only after existing Auth/profile/settings preservation checks and schema checks passed. A failed transaction would have rolled back automatically. The application can be rolled back to the old source without resetting the database (retain the old source and check compatibility).

If production is healthy, do not restore a backup. If a future problem occurs, stop business writes, retain logs, take a fresh backup, and prefer a targeted corrective/forward migration. Restoring the pre-release archives would discard later data if done blindly; do not use `pg_restore --clean` on the live database, restore entire managed Auth schemas over existing ones, or run role creation statements against the managed service without a reviewed recovery procedure. Free-plan recovery remains possible from logical backups, but an actual restore requires a compatible, isolated PostgreSQL/Supabase environment and review of managed Auth/custom triggers/roles. No new paid service or additional installation is required for today's migration; schedule an isolated restore rehearsal when a suitable existing environment is available. See official backup and restore guidance: https://supabase.com/docs/guides/platform/backups and https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore.
