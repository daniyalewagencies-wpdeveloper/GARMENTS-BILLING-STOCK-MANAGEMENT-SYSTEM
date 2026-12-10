> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Current validation — staging integration

See `DATABASE-INTEGRATION-STATUS.md` for live database execution and remaining blockers.

Latest local run: strict TypeScript compilation of the three calculation modules and five direct Node assertions passed. Full dependency installation (`npm ci --offline`) failed with ENOTCACHED; full build/test not rerun.

---

Historical validation from the input source archive (not current deployment status):

# Validation record — updated source package

Actually executed in the editing environment:
- TypeScript 5.8.3 strict compilation of `money.ts`, `salary.ts`, `simple-bill.ts` (ES2020, CommonJS): exit 0.
- Node direct assertions (compiled modules): four-job total 218,056 and all four subtotals; Zara Boys 488,764; ten-service list; saved statement snapshot formatting; seven invalid-input cases; line-level decimal rounding; negative cash-flow formatting; salary partial payment balance and overpayment rejection. All assertions passed.
- TS/TSX syntax transpilation of source and tests: no errors (83 files at first complete syntax check).
- Reset script JavaScript syntax: passed.
- Migrations 005–010 each start a transaction and end with COMMIT. Source-level inspection found no remaining unconditional `ADMIN TRUE` self-grant in the PostgreSQL 16+ migration branch. All four existing 001–004 migration files remain unchanged.

Not executed / blocked:
- `npm ci`: local package cache missing required dependencies; online registry DNS failed with `EAI_AGAIN`. The updated full Vitest, lint, full-project typecheck, production build and browser/React PDF generation could not be run here.
- No PostgreSQL server/psql/Docker or live Supabase credentials were available. No migrations, smoke SQL, remote DB writes or deployment were executed. SQL was statically reviewed, not executed. Role/permission success is not guaranteed until isolated staging verification.
- Physical printer output and hosted password recovery were not tested.

The existing project's earlier reported 20 tests and production build success do not count as proof for the modified source package. Re-run the project's dependency-based validation locally. See START-HERE.md.
