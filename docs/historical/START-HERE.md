> Historical pre-production material. Do not follow migration/setup instructions here for the existing production project. Read `PRODUCTION-DEPLOYMENT.md` at the project root.

# Rashid Press — updated source handover
**Developed by M&D Technologies**

This is the existing project updated in place, not a new framework or replacement database. The original authentication, stock, customers, rates, invoice, payments/ledger, expenses, settings and report code are retained. The main billing path now matches the owner's actual requirement: select garment processing services, enter pieces and rates, calculate a document, save it and print it. No actual money transfer or payment gateway is involved.

## Read this first (Roman Urdu)
- Existing folder ka backup bana lo. VS Code aur running dev server stop karo.
- Is ZIP ko extract karo. Source files ko existing project par copy/replace kar sakte ho **backup ke baad**. `.env.local` aur existing `.owner-password-reset.done` file delete ya overwrite mat karo. ZIP mein private keys, login password, `node_modules`, `.next` aur Git history intentionally nahi hain. Existing dependencies/package lock unchanged hain.
- Existing `.env.local` mein wahi browser-safe Supabase URL/key rakho. Temporary `SUPABASE_SECRET_KEY` remove hona chahiye. Owner email/password aur UUID unchanged hain.
- If using a new folder, copy `.env.local` privately from the original; run `npm ci` (or reuse the original installed dependencies when overlaying). Do not commit `.env.local`.
- Run `npm run dev`, then open `http://localhost:3000/login`. Same existing owner credentials use karo.
- **Quick Bill** sidebar mein primary workflow hai. `+ Create Quick Bill` dashboard par bhi hai.

## Main changes

1. Quick Bill: select the 10 requested services, enter whole pieces and the exact rate; add more service rows and multiple garment jobs. Customer is optional, and saved customer rates can be used. The reference's distinct Packing and Style labels are available as extras. No fixed rate was invented. A saved bill is a document only: no stock consumption, payment, ledger posting or receivables are automatically generated. History, one-way void with reason, A4 PDF, A4/58/80 browser print, and reprint are supported.
2. Employee directory and monthly salary register: employee monthly salary, deductions, advances/partial salary payments, history, outstanding salary, and printable salary slips. Actual **recorded** salary payments create exactly one expense; reversal of the linked expense changes the paid balance. No payroll tax, attendance or bank transfer feature was added. Monthly salary was assumed because no daily/per-piece salary rule was supplied.
3. Migration 005 correction: on PostgreSQL 16+ the newly created helper gets the supported transaction-local `createrole_self_grant='set'` setting; PostgreSQL creates its own bootstrap ADMIN membership. We do not attempt to grant ADMIN back to the grantor. A pre-existing helper gets only a non-inheriting SET grant if needed. Function EXECUTE grants occur while postgres still owns the functions. Existing RPC/RLS and role separation remain. Ledger lookup privileges and locks on immutable allocation records were corrected as well.
4. Print CSS now hides the dashboard chrome only during document printing and keeps the compact Rashid Press table style on paper. Thermal width is set in the document; select matching 58/80 mm paper in the installed printer driver. Actual printer/driver testing is still required.
5. Dashboard/reports show quick-bill document totals **separately** from finalized legacy ledger invoices to avoid counting the same job twice. The original optional manual Payments/Udhaar modules are retained. Use one billing path for each job. Do not expect quick bills to appear as receivables or payment postings. Salary expenses are included in existing active expense totals; do not manually enter a duplicate expense.

## Database setup — choose an approved staging environment

No remote changes have been executed. The last screenshot showed the existing main project labeled Production. **Do not paste untested migrations into a client-live database.** Back up the current project and use a disposable isolated staging project / local Supabase with the same PostgreSQL version and a test owner. On a brand-new staging database only, apply 001–004 once to establish the baseline. On an existing database where 001–004 already exist, do not replay them.

### Fast path: test Quick Bill first without migration 005

`supabase/migrations/202612080009_simple_billing.sql` only depends on 001–002. It creates the owner-scoped calculation-only table, exact generated totals, the requested services, and a read-only summary function; it does not require the helper role. This provides the client's principal bill workflow even while the optional legacy migration blocker is being staged. Run the complete 009 file in the approved staging SQL Editor, then run `supabase/verify_simple_billing.sql`. Expected reference total: 218056, RLS enabled, no anon access or authenticated DELETE/TRUNCATE, generated total true. Connect the app to that staging project and test Quick Bill. If you choose this path, **skip 009 when continuing the full sequence below**. The existing Payments/Expenses tiles will remain unavailable until their own migrations are installed.

### Full integration sequence

1. Take a staging restore point or ensure the project is disposable. Run `supabase/verify_migration_005_readiness.sql` once. If 005 has already committed, do not replay it; review the existing state. If helper/policy/RPC fingerprints are mixed, stop. A clean pre-005 baseline has all 17 old tables with RLS and no helper-owned mutations.
2. In staging only, run `supabase/migrations/202612080005_security_hardening.sql` as one complete script. It is transaction-wrapped. If it fails, stop, preserve the exact SQL error and verify rollback; do not continue to 006–008. If successful, run `verify_migration_005_readiness.sql` once to confirm the expected 16 helper policies and 7 helper-owned mutations, no anon/helper access and no prohibited direct destructive grants. PostgreSQL 16+ may report **two membership grant rows for the same trusted role** (bootstrap ADMIN and separate SET); that is expected. There must be no inherited helper access for non-superuser postgres and no API-role memberships.
3. Execute only missing files, one at a time, in this order:
   - `supabase/migrations/202612080006_payments_and_ledger.sql`
   - `supabase/migrations/202612080007_expenses.sql`
   - `supabase/migrations/202612080008_settings_and_preferences.sql`
   - `supabase/migrations/202612080009_simple_billing.sql` (skip if the fast path already committed)
   - `supabase/migrations/202612080010_employee_salaries.sql`
4. Run `supabase/verify_database_integration.sql`. Expected: 27 app tables with RLS; 25 helper policies; 16 helper-owned mutation RPCs; two calculation/summary invoker functions. No anon access. Quick-bill / employee / salary-month column-scoped writes are intentional; restricted financial/stock tables still deny API direct writes. The managed `supabase_admin` ACLs remain informational. Never use `supabase db push` against the existing database with absent migration history. Do not manually mark migrations applied until the corresponding schema and function state are verified.
5. On staging only, open `supabase/staging_smoke_test.sql`, replace the all-zero placeholder with a dedicated staging auth user's UUID, and run the entire script. It uses owner-scoped authenticated test context, creates temporary records inside one transaction, and ends with ROLLBACK. It tests bill total/void, stock receive/use and negative stock rejection, optional invoice/payment ledger, salary duplicate/overpayment prevention, and expense reversal. Do not use this smoke script on production. A separate signed-in UI check is still required.
6. Test the actual app using the dedicated staging owner. Confirm customer/service selection, exact bill totals, PDFs, printing, stock, expense category selection, salary and report refresh. After success only, schedule a separately approved existing-database rollout. Run only migrations that are missing in that database, keeping a deployment log and backup. If a PostgREST table is confirmed present but its cache remains stale, `NOTIFY pgrst, 'reload schema';` once; never use it to mask missing relations.

## Test the principal client workflow

1. Go to Quick Bill. Select Press / Packing / Checking, enter pieces and rate. Add service rows. Add another job for separate garment job titles. A customer is optional for saved rates.
2. The supplied four-job fixture is `tests/fixtures/rashid-press-jobs.json` (test data only). It totals PKR 218,056. Enter it in staging; download the PDF and compare with the reference image. The original handwritten Zara Boys values total PKR 488,764.
3. Save & Print must save the document once, then open print preview. Cancel the printer dialog; re-open the saved bill. It must still exist and no second financial/stock record should be created. A4 PDF is generated server-side. For thermal printing select 58/80 layout and matching printer-driver paper size.
4. Employees → Add employee. Salaries → create monthly record, record a partial amount, verify remaining and matching single expense. Print salary slip. Reverse a mistaken salary expense in Expenses and verify remaining salary. A second salary record for the same employee/month is rejected. Deductions must be entered before creating the monthly record. This is a basic monthly register, not full payroll.
5. Check dashboard/report values: Quick statements are separate from legacy invoices; salary is included in active expenses once. No money is sent by any module.

## Verification performed in the editing environment

- Strict TypeScript compilation of the new pure calculation modules: PASS.
- Direct Node assertions for both supplied bill totals, job subtotals, invalid input, exact rounding, negative money formatting, salary balance and overpayment rejection: PASS.
- TypeScript/TSX syntax transpilation of the complete source and tests: PASS (see `LOCAL-VALIDATION.md`).
- `npm ci` was blocked by package-registry DNS (`EAI_AGAIN`); the full dependency-based app build, Vitest, lint, full project typecheck, browser/PDF generation and PostgreSQL execution could not be run in this editing environment. The previous Codex report is not proof the newly changed project passes these checks.
- On your Windows project, after dependencies are available, run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`. Then complete staging SQL and owner/printer tests. Report only actual pass results. Production delivery is not yet approved.

## PostgreSQL references for the previous 0LP01 error
- PostgreSQL 17 role attributes: https://www.postgresql.org/docs/17/role-attributes.html
- `createrole_self_grant`: https://www.postgresql.org/docs/17/runtime-config-client.html

The source package intentionally does not contain secrets, downloaded business data, or a live database connection. No promise of a live successful migration or printer output is made until the staged execution is complete.
