# Rashid Press account security and invoice release

This release remains isolated on the feature branch feature/account-security-and-invoice-logo. Do not merge it into main or deploy to production until the staging acceptance gates below are complete.

## Staging status

The owner reports that migration 202612080011_owner_usernames was already applied to staging project nnyygqrxalgmpeeooykx, version 20261210122853. Their recorded results are preflight 5/5, post-migration 7/7, 27/27 business tables, 18/18 required RPCs, 60 RLS policies, and both existing staging accounts preserved. Username validation/update/uniqueness and owner isolation checks passed; temporary test changes were rolled back and business fingerprints were unchanged. Do not rerun migration 011 or migrations 001?010.

The owner separately confirmed staging username update and invoice generation manually. Email login, recovery-link delivery and completion, email-change verification, password-change/session checks, and visual PDF/print acceptance still need completed records before production readiness can be confirmed.

The local browser audit measured login/recovery and the shared AppShell at 320, 375, 390, 430, 768, 1024, and 1366 CSS pixels. No horizontal overflow was measured in the public pages or AppShell fixture; the mobile navigation opened and closed and the desktop sidebar breakpoint behaved as expected. Protected business pages redirect to login in a fresh browser profile, so their authenticated page bodies still need a signed-in review. The fixture routes used for this audit were removed afterward.

The asset at public/branding/rashid-press-logo.png now matches the supplied 1535×1024 RGBA original byte-for-byte. Regular-invoice and consolidated-statement PDF fixtures visibly render that artwork, and the invoice A4 print fixture rendered at 210×297 mm with aligned columns. Thermal print content was reviewed at the 58 mm and 80 mm layout widths; headless Chrome kept its default Letter page size for those roll previews. Select the actual 58/80 mm paper in the browser/printer settings and complete the staging print-preview check before release. No physical printer was tested. The temporary print routes and generated local files were removed.

## Local staging configuration

Keep the ignored, untracked .env.staging.local and production .env.local private and unchanged. The staging launcher scripts/run-staging.ps1 validates the required staging project ref and a loopback site URL, sets staging values in the app process, and clears the legacy admin key.

Required variable names (values belong only in the local file or hosting secret store):

- NEXT_PUBLIC_SUPABASE_URL ? staging project URL; must resolve to project nnyygqrxalgmpeeooykx for this launcher.
- NEXT_PUBLIC_SUPABASE_ANON_KEY ? staging publishable/anon key.
- SUPABASE_SECRET_KEY ? staging server-only key used for private username-to-user resolution; never use a NEXT_PUBLIC_ prefix.
- NEXT_PUBLIC_SITE_URL ? local callback origin, http://localhost:3000.

The test account password and mailbox access must be used locally by the tester; never paste them into chat. Configure exact local Auth redirects in the staging project before exercising email links: http://localhost:3000/auth/callback and http://localhost:3000/reset-password/update. Add the hosted staging origin only when that preview exists.

## Remaining staging acceptance

Using only the existing staging test accounts and their inboxes, record each result:

1. Sign in with the existing email and password; reject an incorrect password; sign out.
2. Set and save a username, then sign in with it in normal and different casing. Confirm a duplicate username is rejected and change the username again.
3. Request recovery by registered email and username. Confirm actual email delivery, open the link, change the password, and verify invalid/expired links are rejected.
4. Change email after current-password verification. Confirm the old email remains active until the required old/new mailbox confirmations complete.
5. Change password after current-password verification; confirm global sessions close and sign in with the new password.
6. Verify signed-out dashboard/settings/account mutations are denied and protected pages redirect to login.
7. Inspect Quick Bill, regular and consolidated invoices, saved reprints, downloaded PDFs, and A4/58 mm/80 mm print previews at target widths. Check the original logo, alignment, totals, and pagination. Do not claim physical printer testing unless it occurs.
8. Recheck existing billing, history, rates, stock, payments, ledger, expenses, staff, salaries, reports, and the PKR 218,056 fixture without modifying production data.

A successful Auth API request is not proof of email receipt. Use a configured SMTP provider and test inboxes; check the inbox and spam folder and finish each confirmation/reset workflow.

## Production security gates

- Confirm public signup is disabled if this remains an owner-only application. Confirm secure email change is enabled so the prior email remains in use until the configured confirmation flow completes.
- A previously read staging Auth settings response reported public signup enabled (disable_signup=false). If this project is owner-only, disable public signup in staging and verify the setting before production. The public settings response did not establish secure-email-change status.
- Configure production SMTP, sender identity, email templates, and exact HTTPS callback/recovery redirect allowlists before production email testing.
- Set a shared edge/WAF rate limit on login and recovery requests, keyed by the actual client IP. The application's in-memory request guard is per process and cannot be the distributed control on Vercel. Ensure the trusted edge overwrites client-provided forwarding headers. Treat Supabase Auth's own limits as an additional layer.
- Keep SUPABASE_SECRET_KEY only in server-side deployment environment variables. Do not use NEXT_PUBLIC_SUPABASE_SECRET_KEY. Do not commit keys or include them in build artifacts. Re-run a generated-bundle secret scan before release.
- The app uses the public anon key for the browser Auth client. Keep RLS and owner checks enabled; do not weaken them to make a page render.

## Production Vercel environment variables

Set these only in the production environment for the existing Vercel project, after final approval:

- NEXT_PUBLIC_SUPABASE_URL ? URL of the existing production Supabase project (not the staging project).
- NEXT_PUBLIC_SUPABASE_ANON_KEY ? publishable/anon key for that same production project.
- SUPABASE_SECRET_KEY ? server-only secret key for that same project, required for private username resolution. Store as an encrypted server environment variable, never with a NEXT_PUBLIC_ prefix.
- NEXT_PUBLIC_SITE_URL ? canonical HTTPS production origin, with no callback path, for example https://your-approved-production-domain.

No database password, SMTP credential, service-role key, or staging key belongs in source control. Configure SMTP in Supabase Auth/email provider settings. If Vercel supplies an external host URL, explicitly set NEXT_PUBLIC_SITE_URL to the canonical domain so email callbacks do not use a preview or localhost origin. Add only the exact production callback and recovery URLs to the production Auth allowlist.

## Safe release order

1. Complete and record all staging acceptance items above; confirm the target Vercel and Supabase project identities independently.
2. Review and back up the production database and configuration. Do not reset production or modify the owner account during rollout.
3. After final approval, apply only the reviewed additive migration 202612080011_owner_usernames.sql to production once. Never replay migrations 001?010 or the already completed staging migration.
4. Deploy this feature branch to a Vercel preview first with staging-only environment values. Complete the preview auth, recovery, PDF, and regression checks.
5. After final acceptance, merge through the normal review process and configure the four production variables above plus the Auth/SMTP/WAF settings. No production deployment is authorized by this document alone.
6. After release, verify sign-in, recovery, owner access, billing, inventory, invoices, reports, and PDF output. If the app must be rolled back, return to stable commit 1f1b35804cf62d8338413d4b8e3b90ec2b2db999 while leaving the additive nullable username column unused; do not drop schema or reset the database.

Branding throughout the software must remain exactly: Developed by M&D Technologies.
