> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Database Schema

## Platform

Supabase PostgreSQL. Use version-controlled SQL migrations. Financial values use `NUMERIC(18, 2)` or integer minor units with no floating-point arithmetic. Whole-stock quantities use positive integer constraints.

## Ownership Model

A single owner is supported initially. Every business record carries `owner_id` referencing `auth.users(id)` or a profile key, and RLS policies scope reads and writes to `auth.uid()`. Public registration remains disabled.

## Phase 1 Foundation Tables

### `profiles`

- `id uuid` primary key, foreign key to `auth.users(id)`
- `email text`
- `display_name text`
- `created_at timestamptz`
- `updated_at timestamptz`

### `business_settings`

- `id uuid` primary key
- `owner_id uuid` unique, foreign key to `auth.users(id)`
- Business identity fields: name, logo URL, phone, email, address
- Invoice fields: header, footer, terms, prefix, starting/next sequence, previous-outstanding visibility, reference visibility
- timestamps

### `document_sequences`

- `id uuid` primary key
- `owner_id uuid`
- `document_type text`
- `last_number bigint`
- unique (`owner_id`, `document_type`)

### `audit_logs`

- `id bigint` identity primary key
- `owner_id uuid`
- `action_type text`
- `record_type text`
- `record_id text`
- `reason text nullable`
- `previous_values jsonb nullable`
- `new_values jsonb nullable`
- `created_at timestamptz`

## Master Data Tables

- `customers`: stable customer ID/code, identity, address, opening balance, opening balance date, notes, active status, timestamps, owner ID.
- `brands`: brand ID/code, name, description, active status, timestamps, owner ID.
- `customer_brands`: owner, customer, brand; unique pair and association integrity.
- `services`: service ID/code, name, description, default rate, billing unit, active status, timestamps, owner ID.
- `customer_service_rates`: owner, customer, service, rate, effective timestamps, active status; unique active/current key as defined during implementation.

## Stock Tables

- `stock_lots`: owner, customer, brand, lot ID/reference, external lot, style, description, receiving date, received quantity, status, timestamps.
- `stock_movements`: owner, lot, customer, brand, transaction type, movement date, quantity, remaining snapshot or derived result, notes, idempotency key, timestamps.

Usage cannot exceed lot availability. Corrections use audited reversal/adjustment movements. Derived available quantities must reconcile received minus used, with database locking in movement transactions.

## Billing Tables

- `daily_entries`: owner, customer, brand, optional stock lot, date, optional style, status, notes, timestamps.
- `daily_entry_items`: owner, entry, service snapshot name/unit/rate, quantity, amount, billed status, invoice link protection.
- `invoices`: owner, sequential number, customer, brand, optional lot/reference, date, due date, status, payment status, totals, amount received, balance, notes, terms snapshot, timestamps.
- `invoice_items`: owner, invoice, service snapshot name/unit/rate/quantity/amount, position.
- `invoice_entry_links`: owner, invoice, daily entry/item, unique links preventing duplicate billing.

Draft invoices do not post ledger entries. Finalization and entry status updates run in one transaction. Cancellation requires controlled reversal and payment reallocation rules.

## Financial Tables

- `payments`: owner, customer, optional direct invoice, payment date, receipt number, amount, method, reference, reversal status, idempotency key, timestamps.
- `payment_allocations`: owner, payment, invoice, amount, timestamps.
- `ledger_entries`: owner, customer, date, reference type and number, description, debit, credit, unique source reference, reversal status, timestamps.

A payment's ledger credit must not be duplicated through allocations. Invoice finalization posts a debit. Opening balance posts exactly once. Payment posting posts one credit; allocations only distribute that payment.

## Indexes and Constraints

Required indexes include owner/customer/brand/date combinations, invoice number uniqueness per owner, payment and stock dates, lot IDs, invoice payment status, and ledger customer/date/reference fields. Enforce positive/whole stock quantities and non-negative allocation values. Use unique document and idempotency keys to prevent duplicate requests.

## Relationships

- Customers own brands through `customer_brands`.
- Stock lots reference customer and brand and receive immutable movement history.
- Daily entries reference optional stock lots and snapshot service values in item records.
- Finalized invoices reference snapshot customer/brand invoice data and have immutable items.
- Invoices and payments connect through allocations.
- Ledger entries reference audited source records through unique source references.

## Implemented Migration Files

- `202612080001_foundation.sql`: profiles, business settings, sequences, audit logs, auth trigger, foundation RLS.
- `202612080002_master_data.sql`: customers, brands, customer-brand associations, services, customer-specific rates.
- `202612080003_stock_management.sql`: stock lots, stock movements, atomic receive/usage RPC functions.
- `202612080004_billing_engine.sql`: daily entries, invoice snapshots, invoice items, entry links, ledger entries, finalization/cancellation RPC functions.
- `202612080005_security_hardening.sql`: selected TRUNCATE/DELETE privilege revocations with effective-privilege assertions; prepared but not applied.

The user reports migrations `202612080001` through `202612080004` were applied manually in Supabase SQL Editor. Do not reapply them. The security migration remains pending. Live history, owner records, RLS, and effective privileges require `verify_phases_1_to_4.sql` and authenticated/catalog checks.

## RLS Baseline

Enable RLS on every business table. Standard policy: select/insert/update/delete only when `owner_id = auth.uid()`. Functions that mutate cross-table financial or stock state must run with a security invoker owner context or a tightly scoped security definer and explicit authorization checks. Never use browser-only filtering as authorization.

## Latest calculation-first additions
`simple_bills` (009): owner-scoped immutable JSON job/service snapshots, exact generated numeric total, one-way Active → Voided status with reason, owner RLS and restricted column grants. `simple_bill_total(jsonb)` validates whole pieces/rates and computes rounded row totals; `simple_bill_summary(date,date)` sums only active document statements under invoker RLS. Neither creates financial postings. `employees`, `salary_months`, `salary_payments` (010): owner-scoped employee master, one frozen monthly salary/deduction amount per employee/month and one link from each recorded salary payment to an existing expense. The salary payment RPC checks remaining salary while locking the month, posts an expense once and links it in the same DB transaction. Active linked expenses are the paid amount; reversals reduce it. The current overall database has 27 expected business tables after 005–010.
