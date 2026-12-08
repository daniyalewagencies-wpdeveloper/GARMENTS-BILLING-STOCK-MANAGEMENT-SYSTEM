# MASTER DEVELOPMENT PROMPT

## PROJECT: GARMENTS BILLING & STOCK MANAGEMENT SYSTEM

**Developed by: M&D Technologies**

Act as a senior full-stack software engineer, database architect, UI/UX designer, and QA engineer.

Your task is to build a complete, production-ready, secure, responsive, and fully functional Garments Billing & Stock Management System for a garment checking, packing, and processing service business in Pakistan.

This is a real commercial client project, not a demonstration website or a generic dashboard template.

The application must replace the client's existing manual registers and provide accurate billing, customer-specific service rates, incoming clothing stock tracking, stock consumption tracking, invoice generation, payment management, outstanding balance tracking, and customer ledgers.

Follow all the requirements below carefully.

---

## 1. DEVELOPMENT INSTRUCTIONS

Before writing application code:

1. Inspect the current VS Code workspace and identify existing files, dependencies, and configurations.
2. If the workspace is empty, initialize the project using the specified technology stack.
3. Create a structured implementation plan.
4. Create the following documentation files:
   - `README.md`
   - `PROJECT_REQUIREMENTS.md`
   - `DATABASE_SCHEMA.md`
   - `IMPLEMENTATION_PLAN.md`
   - `PROGRESS.md`
   - `TESTING_CHECKLIST.md`
5. Break the implementation into logical development phases.
6. Implement actual functionality, not placeholder pages or static UI components pretending to work.
7. Preserve existing working functionality when modifying files.
8. After completing each phase, run relevant tests, type checks, lint checks, and build verification.
9. Update `PROGRESS.md` after each completed phase.
10. Do not claim a feature is complete unless its functionality has been implemented and verified.
11. Never hardcode financial calculations, dashboard statistics, customer records, or invoice totals.
12. Use seed data only in a clearly separated development environment.
13. Never expose database credentials, API secrets, or service-role keys.
14. Do not add unnecessary paid services or dependencies.
15. Ask for essential credentials or business decisions only when they genuinely block implementation.
16. Continue with independent tasks whenever external credentials are unavailable.
17. Do not deploy to production until the application passes testing and deployment is authorized.
18. Use current stable, mutually compatible dependency versions and commit the package lockfile.

---

## 2. PROJECT BRANDING

Developer company: **M&D Technologies**

Application name: Garments Billing & Stock Management System.

Use the exact text:

**Developed by M&D Technologies**

Display developer branding in:

- Login page footer.
- Application sidebar footer.
- Settings or About page.

The business owner must be able to configure their own:

- Business name.
- Business logo.
- Phone number.
- Email address.
- Business address.
- Invoice header.
- Invoice footer.
- Terms and conditions.

Business branding must remain separate from developer branding.

Do not use Zerry Technologies anywhere in the project, source code branding, UI, invoices, or documentation.

Client invoices should primarily display the client's own business identity.

---

## 3. TECHNOLOGY STACK

Use the following technology stack:

- Next.js with App Router.
- TypeScript with strict type checking.
- Tailwind CSS.
- shadcn/ui components.
- Lucide React icons.
- Supabase PostgreSQL database.
- Supabase Authentication.
- Supabase Row Level Security.
- Next.js Server Actions or Route Handlers.
- React Hook Form.
- Zod validation.
- Recharts for meaningful dashboard charts.
- React PDF for invoice generation.
- ExcelJS for Excel exports.
- Vitest or equivalent for unit testing.
- Playwright for end-to-end testing.
- Vercel-compatible deployment.
- PWA installation support for mobile devices.

Use a clean, modular, scalable project architecture.

Keep business logic, database queries, validation, and presentation components separated.

The application must use:

- Currency: PKR.
- Currency display: Rs.
- Business timezone: Asia/Karachi.
- Date display: DD MMM YYYY.
- English as the default interface language.

Store timestamps consistently and convert them to Pakistan local time when displaying business records.

---

## 4. UI/UX DESIGN REQUIREMENTS

Build a professional business management application rather than a generic AI-generated admin dashboard.

Design direction:

- Clean enterprise SaaS interface.
- White or soft neutral backgrounds.
- Dark navy sidebar.
- Professional blue accent color.
- Modern typography using Inter or Geist.
- Consistent spacing and alignment.
- Clear information hierarchy.
- Subtle borders and shadows.
- Minimal unnecessary decoration.
- Professional tables and forms.
- Accessible contrast and keyboard navigation.

Avoid:

- Excessive gradients.
- Excessive glassmorphism.
- Unnecessary animations.
- Oversized headings.
- Decorative illustrations.
- Fake dashboard statistics.
- Non-functional buttons.
- Excessively rounded cards.
- Unnecessary complexity.

The software should be easy to operate for a business owner who currently maintains handwritten registers.

Prioritize fast data entry.

Provide:

- Searchable dropdowns.
- Keyboard-friendly forms.
- Numeric input fields.
- Automatic calculations.
- Form validation.
- Loading states.
- Empty states.
- Error messages.
- Confirmation dialogs for financial actions.
- Success notifications.
- Responsive mobile navigation.
- Mobile-friendly tables or card views.
- Pagination for large datasets.

Do not allow accidental double submission of invoices, payments, or stock movements.

---

## 5. MAIN APPLICATION NAVIGATION

Create the following main navigation modules:

1. Dashboard
2. Customers
3. Brands
4. Services & Rates
5. Stock Management
   - Stock Overview
   - Receive Stock
   - Record Usage
   - Stock History
6. Daily Billing Entries
7. Invoices
   - Create Invoice
   - Create Consolidated Invoice
   - All Invoices
8. Payments
9. Customer Ledger
10. Reports
11. Settings

Use a collapsible desktop sidebar and responsive mobile navigation.

Include quick actions for:

- New Invoice
- Receive Stock
- Record Stock Usage
- Add Daily Entry
- Receive Payment
- Add Customer

All navigation items must connect to functional application pages.

---

## 6. AUTHENTICATION AND SECURITY

The application is intended for a single business owner.

Implement:

- Secure email and password login.
- Password reset.
- Secure session handling.
- Logout.
- Protected application routes.
- Server-side authorization checks.
- Supabase Row Level Security on all business tables.

Public user registration must be disabled.

The initial owner account should be provisioned securely through Supabase.

Do not implement employee accounts, payroll, or complex permission management in the initial release.

Every business record must be associated with the authenticated owner.

An unauthenticated user must not be able to access any customer, stock, invoice, payment, or ledger information.

Never rely solely on frontend authentication or validation.

---

## 7. DASHBOARD MODULE

Create a dashboard that displays real database-driven business statistics.

Summary cards:

- Total billed amount.
- Total payments received.
- Total outstanding customer balance.
- Total invoices.
- Unpaid invoices.
- Partially paid invoices.
- Total boriyan received.
- Total boriyan used.
- Available boriyan in shop.
- Unbilled daily entries.

Include:

- Monthly billing chart.
- Billing versus payment collection chart.
- Recent invoices.
- Recent payments.
- Recent stock receiving activity.
- Recent stock usage activity.
- Customers with outstanding balances.

Provide date filters:

- Today.
- Last 7 days.
- This month.
- Last month.
- This year.
- Custom date range.

Make sure period-based metrics and current cumulative balances are clearly labeled.

Current outstanding balances and available stock must not change incorrectly when filtering historical transactions.

All statistics must be calculated from actual database records.

---

## 8. CUSTOMER MANAGEMENT

Create a complete customer management module.

Customer fields:

- Unique customer ID.
- Customer name.
- Company name.
- Phone number.
- Optional email.
- Address.
- Opening balance.
- Opening balance date.
- Notes.
- Active or inactive status.
- Created timestamp.
- Updated timestamp.

Features:

- Add customer.
- Edit customer.
- Search customers.
- View customer profile.
- Archive customer.
- View associated brands.
- View customer-specific service rates.
- View customer invoices.
- View stock received and used.
- View payment history.
- View complete customer ledger.
- View outstanding balance.

Opening balances must support existing amounts owed by customers and should be recorded as proper ledger transactions.

Never double-count opening balances.

Customers with existing financial or stock records must not be permanently deleted.

---

## 9. GARMENT BRAND MANAGEMENT

Customers and garment brands are separate entities.

For example:

- ABC Garments is the customer responsible for payment.
- Zara Boys is the garment brand being processed.

A customer may have multiple brands, and the same brand may be associated with multiple customers.

Create brand management with:

- Brand ID.
- Brand name.
- Optional description.
- Customer associations.
- Active or inactive status.

When creating stock records, daily entries, or invoices, show the brands associated with the selected customer.

Allow an authorized owner to associate an existing brand or add a new brand when required.

Provide customer-wise and brand-wise billing and stock history.

---

## 10. SERVICES AND CUSTOMER-SPECIFIC RATES

Create a configurable service catalog.

Initial example services:

| Service | Example Rate (PKR) |
|---|---:|
| Rechecking | 6 |
| Quantity Checking | 2 |
| B-Checking | 6 |
| Dubai Packing | 40 |
| Tally | 11 |
| Mix Checking | 6 |

These are example values only. The owner must be able to configure actual service names and prices.

Each service should support:

- Service ID.
- Service name.
- Description.
- Default rate.
- Billing unit.
- Active or inactive status.

Billing units should support pieces, boriyan, or another configurable unit.

Create a separate customer-specific rate management system.

Example:

- Customer A: Rechecking at Rs. 6 per piece.
- Customer B: Rechecking at Rs. 7 per piece.
- Customer C: Rechecking at Rs. 5 per piece.

Rate selection workflow:

1. Select customer.
2. Select service.
3. Automatically load the customer's configured rate.
4. If no customer-specific rate exists, show the default rate clearly.
5. Allow the owner to override the rate for the current transaction.
6. Allow permanent rate updates only through an explicit action.

Store a snapshot of the service name, billing unit, and rate in each billing record.

Changing a service rate must never change historical daily entries or finalized invoices.

---

## 11. STOCK MANAGEMENT — BORIYAN TRACKING

This is a core requirement.

The business receives clothing stock at the shop in bags or bales, locally called boriyan.

The owner needs to record:

- When stock arrived.
- Which customer and brand it belongs to.
- How many boriyan arrived.
- How many boriyan have been used.
- How many boriyan remain available in the shop.

This is basic incoming stock and consumption tracking, not a full warehouse ERP.

### 11.1 Stock Receiving

Create a Receive Stock form.

Fields:

- Automatically generated receiving reference.
- Receiving date.
- Customer.
- Garment brand.
- Automatically generated lot or batch ID.
- Optional external lot number.
- Optional style number.
- Number of boriyan received.
- Optional clothing description.
- Notes.

Required fields must be clearly indicated.

Each receiving transaction should create a separate stock lot so that receiving dates and historical stock quantities are preserved.

### 11.2 Stock Usage

Create a Record Stock Usage form.

Fields:

- Usage date.
- Customer.
- Brand.
- Stock lot.
- Currently available boriyan.
- Number of boriyan used.
- Optional notes.

The owner must be able to select an existing lot and record usage against it.

Automatically calculate available stock.

Formula:

Available Stock = Total Received - Total Used

Example:

- 10 boriyan received on 08 December.
- 2 boriyan used.
- 8 boriyan remaining.
- Another 3 boriyan used later.
- 5 boriyan remaining.

Stock usage must be recorded as separate historical transactions instead of overwriting the original receiving quantity.

### 11.3 Stock Overview

Display:

- Total boriyan received.
- Total boriyan used.
- Total available boriyan.
- Customer-wise stock.
- Brand-wise stock.
- Lot-wise stock.
- Receiving date.
- Most recent usage date.

Stock lot statuses:

- Available.
- Partially Used.
- Fully Used.
- Cancelled, where applicable.

### 11.4 Stock History

Provide a transaction history showing:

| Date | Customer | Brand | Lot | Received | Used | Remaining |
|---|---|---|---|---:|---:|---:|

Include filters for:

- Date range.
- Customer.
- Brand.
- Lot number.
- Transaction type.
- Stock status.

Allow PDF and Excel exports.

### 11.5 Stock Validation Rules

- Received quantity must be a positive whole number.
- Used quantity must be a positive whole number.
- Used quantity cannot exceed available stock.
- Stock cannot become negative.
- Prevent duplicate stock submissions.
- Validate stock availability inside an atomic database transaction.
- Concurrent usage requests must not consume the same available stock twice.
- Preserve historical stock movements.
- Corrections must create an auditable reversal or adjustment.
- Do not allow cancellation of stock receiving if dependent usage exists unless a valid reversal workflow is completed.

Do not implement individual garment-level inventory, barcode tracking, manufacturing stages, or dispatch management unless requested later.

For the initial release, assume stock is tracked in whole boriyan only.

### 11.6 Stock and Billing Relationship

Stock quantity and billable service quantity must remain independent.

Receiving or using one bori must not automatically create an invoice.

For example:

- Received stock: 10 boriyan.
- Used stock: 2 boriyan.
- Remaining stock: 8 boriyan.
- Rechecking service performed: 2,602 pieces.

The service quantity can differ from the stock quantity.

Allow daily entries and invoices to optionally reference a stock lot.

Stock records must not create outstanding customer balances automatically.

The owner can create a direct invoice even when no stock lot is selected.

---

## 12. DAILY BILLING ENTRIES

Create a module where the owner can record completed garment services on a daily basis without immediately generating an invoice.

Fields:

- Entry ID.
- Entry date.
- Customer.
- Brand.
- Optional stock lot.
- Optional style number.
- Service.
- Quantity.
- Billing unit.
- Customer-specific rate.
- Amount.
- Notes.
- Billing status.

Automatic formula:

Amount = Quantity × Rate

Allow the owner to add multiple service rows in one entry session.

Billing statuses:

- Unbilled.
- Billed.
- Cancelled.

Example:

| Date | Service | Quantity | Rate | Amount |
|---|---|---:|---:|---:|
| Dec 1 | Rechecking | 1000 | 6 | 6000 |
| Dec 2 | Rechecking | 800 | 6 | 4800 |
| Dec 3 | Rechecking | 802 | 6 | 4812 |

Total quantity: 2602.

Total amount: Rs. 15,612.

These daily entries must remain unbilled until included in a finalized invoice.

Unbilled entries must not increase the customer's outstanding invoice balance.

Allow filtering by customer, brand, service, lot, date range, and billing status.

Allow editing and cancellation of unbilled entries.

Billed entries must be protected from unauthorized modification.

---

## 13. INVOICE MANAGEMENT

The system must support two invoice creation methods.

### METHOD A: DIRECT INVOICE

Workflow:

1. Click Create Invoice.
2. Select customer.
3. Select garment brand.
4. Choose invoice date.
5. Optionally select stock lot or reference.
6. Add service rows.
7. Enter quantities.
8. Automatically load customer-specific rates.
9. Calculate line amounts.
10. Calculate grand total.
11. Optionally record an initial received payment.
12. Preview invoice.
13. Save draft or finalize invoice.
14. Generate PDF.
15. Print or share invoice.

### METHOD B: CONSOLIDATED INVOICE

Workflow:

1. Select customer and brand.
2. Select date range.
3. Retrieve eligible unbilled daily entries.
4. Allow individual or bulk entry selection.
5. Preview selected entries.
6. Group matching services only when their rates, units, and relevant descriptions match.
7. Preserve individual source entry references.
8. Calculate invoice total.
9. Preview invoice.
10. Finalize invoice.
11. Mark selected entries as billed.
12. Link selected entries permanently to the finalized invoice.

Prevent mixing unrelated customers or brands in a consolidated invoice.

A daily billing entry must never be billed twice.

Enforce duplicate billing prevention at the database level, not only through frontend filters.

Invoice creation and daily-entry status updates must complete in a single database transaction.

### Invoice Fields

- Unique invoice ID.
- Unique sequential invoice number.
- Invoice date.
- Optional due date.
- Customer.
- Brand.
- Optional lot or reference number.
- Multiple service rows.
- Quantity.
- Unit.
- Rate.
- Line amount.
- Grand total.
- Amount in words.
- Amount received.
- Remaining invoice balance.
- Optional previous customer outstanding balance.
- Notes.
- Terms and conditions.

Invoice numbering example:

INV-000001

Invoice lifecycle statuses:

- Draft.
- Finalized.
- Cancelled.

Payment statuses must be tracked separately:

- Unpaid.
- Partially Paid.
- Paid.

Invoice payment status must be derived from actual allocated payments.

### Invoice Management Features

- Search invoices.
- Filter by date.
- Filter by customer.
- Filter by brand.
- Filter by payment status.
- View invoice.
- Edit draft invoice.
- Finalize invoice.
- Duplicate invoice as a new draft.
- Download PDF.
- Print invoice.
- Share invoice.
- Record payment.
- Cancel invoice through a controlled workflow.

Do not permanently delete finalized financial invoices.

Cancelled invoices must preserve their historical records and cancellation reasons.

If a finalized invoice has payments, require a valid payment reallocation or reversal workflow before cancellation.

Reopen linked daily entries only after the invoice has been successfully cancelled.

---

## 14. BILLING CALCULATION ACCEPTANCE TEST

Use the following real-world billing example as a financial calculation test.

Brand: Zara Boys.

| Service | Quantity | Rate | Expected Amount |
|---|---:|---:|---:|
| Rechecking | 2602 | 6 | 15612 |
| Quantity Checking | 14825 | 2 | 29650 |
| B-Checking | 5154 | 6 | 30924 |
| Dubai Packing | 8024 | 40 | 320960 |
| Tally | 8024 | 11 | 88264 |
| Mix Checking | 559 | 6 | 3354 |

Expected Grand Total:

**Rs. 488,764**

The calculation engine must produce exactly this result.

Use this dataset in automated tests.

Do not insert this example as an actual production invoice.

Use PostgreSQL NUMERIC types and precise decimal arithmetic or integer minor units for money calculations.

Do not use floating-point arithmetic for financial totals.

Validate and calculate financial amounts again on the server and database.

Do not trust totals sent by the client browser.

---

## 15. PDF INVOICE DESIGN

Generate professional A4 PDF invoices.

Invoice layout:

- Company logo.
- Business name.
- Company contact details.
- Business address.
- INVOICE heading.
- Invoice number.
- Invoice date.
- Customer details.
- Garment brand.
- Optional reference or lot number.
- Professional service table.

Table columns:

- Serial number.
- Service description.
- Quantity.
- Unit.
- Rate.
- Amount.

Financial summary:

- Grand total.
- Amount received.
- Remaining invoice balance.
- Previous customer outstanding, when enabled.
- Total customer outstanding, clearly separated.
- Amount in words.

Footer:

- Notes.
- Terms and conditions.
- Authorized signature area.
- Optional customer signature area.

Use clean typography, white backgrounds, subtle borders, and professional alignment.

Support invoices containing multiple pages.

Repeat table headers when necessary.

Avoid clipped content and overlapping text.

Invoice PDFs must use actual saved invoice data.

Historical invoices must preserve their original financial information.

Provide:

- PDF download.
- Print functionality.
- Native file sharing where supported.
- WhatsApp sharing fallback using a prepared text message and manually attachable PDF.

Do not claim automated WhatsApp PDF delivery without a real authorized messaging integration.

---

## 16. PAYMENTS AND OUTSTANDING BALANCES

Create a complete payment collection module.

The business may receive payments in installments.

Payment fields:

- Unique payment ID.
- Unique receipt number.
- Payment date.
- Customer.
- Optional selected invoice.
- Payment amount.
- Payment method.
- Payment reference.
- Notes.

Payment methods:

- Cash.
- Bank Transfer.
- Cheque.
- Other.

Support:

- Full invoice payments.
- Partial invoice payments.
- Customer-level payments.
- Payment allocation across multiple invoices.
- Unallocated customer credit or advance payments.
- Payment history.
- Payment receipts.
- Auditable payment reversals.

Example:

Invoice total: Rs. 488,764.

First payment: Rs. 200,000.

Remaining invoice balance: Rs. 288,764.

Second payment: Rs. 100,000.

Remaining invoice balance: Rs. 188,764.

Final payment: Rs. 188,764.

Remaining invoice balance: Rs. 0.

Payment status: Paid.

When receiving customer-level payments:

- Allow manual invoice allocation.
- Provide optional oldest-invoice-first allocation.
- Preserve any excess payment as customer credit.
- Never allocate more than the remaining amount of an invoice.
- Never allocate more than the available payment amount.

Customer credits must not be represented as negative invoice balances.

Payment records and payment allocations must be separate database entities.

Payment receipts must not be counted twice in customer ledger calculations.

Use atomic database transactions when recording payments, allocations, and financial ledger entries.

---

## 17. CUSTOMER LEDGER — DIGITAL KHATA

Every customer must have a complete financial account statement.

Ledger columns:

- Date.
- Reference number.
- Description.
- Debit.
- Credit.
- Running balance.

Transaction types:

- Opening balance.
- Finalized invoice.
- Payment received.
- Invoice reversal.
- Payment reversal.
- Authorized adjustment.

Financial rules:

- Invoice increases customer balance.
- Payment decreases customer balance.
- Opening balance is recorded exactly once.
- Cancelled transactions are reversed through auditable entries.
- Payment allocation does not create another ledger credit.
- Draft invoices do not affect ledger balance.
- Unbilled daily entries do not affect ledger balance.
- Stock receiving and usage do not affect ledger balance.

Running balance formula:

Previous Balance + Debit - Credit

Customer balance must reconcile with finalized invoices, payments, opening balances, credits, and adjustments.

Display:

- Opening balance.
- Total billed amount.
- Total payments.
- Outstanding balance.
- Available customer credit.
- Closing balance.

Include date-range filtering.

When applying a date filter, calculate the correct brought-forward balance.

Allow PDF and Excel statement exports.

---

## 18. REPORTS MODULE

Implement functional business reports using actual database information.

Required reports:

1. Daily billing report.
2. Monthly billing report.
3. Yearly billing report.
4. Customer-wise billing report.
5. Brand-wise billing report.
6. Service-wise billing report.
7. Outstanding payments report.
8. Payment collection report.
9. Unbilled daily entries report.
10. Stock receiving report.
11. Stock usage report.
12. Available stock report.
13. Customer ledger statement.

Provide relevant filters:

- Start date.
- End date.
- Customer.
- Brand.
- Service.
- Stock lot.
- Payment status.

Include:

- On-screen report preview.
- Relevant totals.
- PDF export.
- Excel export.
- Print functionality.

Ensure exported reports match the applied filters and displayed data.

Do not include fake profit calculations because business expenses and operating costs are not part of the current scope.

---

## 19. BUSINESS SETTINGS

Create a settings module with:

### Business Profile

- Business name.
- Logo upload.
- Contact number.
- Email.
- Address.

### Invoice Settings

- Invoice prefix.
- Starting invoice number before initial use.
- Default terms and conditions.
- Invoice footer.
- Show or hide previous outstanding balance.
- Show or hide optional reference fields.

Prevent invoice numbering settings from creating duplicate historical invoice numbers.

### Account Settings

- Owner email.
- Change password.
- Password reset.
- Logout.

### Data Management

- Customer data export.
- Invoice data export.
- Payment data export.
- Stock data export.
- Full business data export.

Use supported database backup methods and document the backup and restore procedure.

Do not describe Excel or CSV exports as complete database backups.

Clearly display:

Developed by M&D Technologies.

---

## 20. DATABASE ARCHITECTURE

Design a normalized PostgreSQL relational database.

Create version-controlled Supabase SQL migrations.

Recommended database entities:

### Master Data

- `profiles`
- `business_settings`
- `customers`
- `brands`
- `customer_brands`
- `services`
- `customer_service_rates`

### Stock Management

- `stock_lots`
- `stock_movements`

### Billing

- `daily_entries`
- `invoices`
- `invoice_items`
- `invoice_entry_links`

### Financial Management

- `payments`
- `payment_allocations`
- `ledger_entries`

### System Management

- `document_sequences`
- `audit_logs`

All required tables must include appropriate:

- Primary keys.
- Foreign keys.
- Owner identifiers.
- Created timestamps.
- Updated timestamps where applicable.
- Data validation constraints.
- Indexes.
- Unique constraints.
- Row Level Security policies.

Enforce customer and brand associations.

Use precise database numeric types for monetary values.

Stock quantities must be whole numbers in the initial release.

Use configurable, validated service quantity units.

Do not maintain several independently editable versions of the same financial balance.

Use transaction records and derived queries or controlled database functions as the source of truth.

Protect financial and stock consistency using database constraints, row locking, and transactional functions where necessary.

Implement indexes for customer IDs, brand IDs, invoice dates, payment dates, stock dates, invoice numbers, and frequently used filters.

Use unique source references to prevent duplicate financial posting.

Document all database relationships in `DATABASE_SCHEMA.md`.

---

## 21. AUDIT LOGS AND DATA INTEGRITY

Record important business actions:

- Invoice creation.
- Invoice finalization.
- Invoice cancellation.
- Payment recording.
- Payment reversal.
- Service rate changes.
- Stock receiving.
- Stock usage.
- Stock adjustments.
- Opening balance creation.

Audit log fields:

- Action type.
- Record type.
- Record ID.
- Owner ID.
- Timestamp.
- Previous values where appropriate.
- New values where appropriate.
- Reason for correction or reversal.

Never silently overwrite finalized financial records.

Prevent duplicate requests using idempotency keys or equivalent database-backed controls.

Protect against race conditions in:

- Sequential invoice numbering.
- Stock consumption.
- Invoice finalization.
- Daily entry allocation.
- Payment allocation.
- Financial transaction posting.

---

## 22. RESPONSIVE DESIGN AND PWA

The application must work properly on:

- Desktop computers.
- Laptops.
- Tablets.
- Android mobile phones.
- iPhones.

Optimize for common widths including:

- 360px.
- 390px.
- 768px.
- 1024px.
- 1440px.

Provide:

- Mobile-friendly invoice entry.
- Large and accessible touch targets.
- Responsive numeric forms.
- Collapsible sidebar.
- Mobile navigation drawer.
- Horizontal scrolling only where necessary.
- Responsive invoice previews.

Implement PWA manifest and installation support.

The application requires internet access.

Do not implement offline financial transaction synchronization in this version.

Do not cache sensitive invoice, payment, stock, or customer data in a public service worker cache.

Provide a clear connection error when internet access is unavailable.

---

## 23. PROJECT STRUCTURE

Use a maintainable structure similar to:

```text
src/
  app/
    (auth)/
      login/
      reset-password/
    (dashboard)/
      dashboard/
      customers/
      brands/
      services/
      stock/
      daily-entries/
      invoices/
      payments/
      ledger/
      reports/
      settings/
    api/
  components/
    ui/
    layout/
    dashboard/
    customers/
    stock/
    invoices/
    payments/
    reports/
  features/
    customers/
    brands/
    services/
    stock/
    billing/
    payments/
    ledger/
    reports/
  lib/
    supabase/
    auth/
    calculations/
    validations/
    pdf/
    exports/
    utils/
  types/
  hooks/

supabase/
  migrations/
  seed.sql

tests/
  unit/
  integration/
  e2e/

public/

.env.example
README.md
PROJECT_REQUIREMENTS.md
DATABASE_SCHEMA.md
IMPLEMENTATION_PLAN.md
PROGRESS.md
TESTING_CHECKLIST.md
```

Adapt this structure when necessary, but maintain separation of responsibilities.

Avoid unnecessary abstraction and duplicated business logic.

---

## 24. DEVELOPMENT PHASES

### PHASE 1 — FOUNDATION

- Inspect workspace.
- Initialize application.
- Install required dependencies.
- Configure TypeScript.
- Configure Tailwind CSS.
- Configure application routing.
- Create dashboard layout.
- Create navigation.
- Integrate Supabase authentication.
- Create database migrations.
- Implement owner-based security policies.
- Prepare environment configuration.

### PHASE 2 — MASTER DATA

- Customer management.
- Brand management.
- Customer-brand associations.
- Service management.
- Customer-specific service rates.
- Search and filtering.

### PHASE 3 — STOCK MANAGEMENT

- Stock receiving.
- Lot generation.
- Stock usage.
- Available stock calculation.
- Stock history.
- Stock validation.
- Stock reversal and adjustment controls.

### PHASE 4 — BILLING ENGINE

- Daily billing entries.
- Direct invoice creation.
- Consolidated invoice creation.
- Financial calculation engine.
- Invoice numbering.
- Invoice lifecycle.
- Duplicate billing prevention.
- PDF invoice generation.

### PHASE 5 — PAYMENTS AND LEDGER

- Payment recording.
- Partial payments.
- Customer-level payments.
- Payment allocations.
- Customer credits.
- Opening balances.
- Running customer ledger.
- Outstanding balances.
- Payment receipts.

### PHASE 6 — DASHBOARD AND REPORTS

- Real dashboard statistics.
- Financial charts.
- Stock summaries.
- Reports and filters.
- PDF exports.
- Excel exports.
- Business settings.

### PHASE 7 — TESTING AND OPTIMIZATION

- Unit testing.
- Database integration testing.
- End-to-end testing.
- Security testing.
- Responsive testing.
- Financial reconciliation.
- Stock consistency testing.
- PDF layout testing.
- Production build verification.

### PHASE 8 — DELIVERY PREPARATION

- Environment variable documentation.
- Supabase setup instructions.
- Vercel deployment instructions.
- Database backup instructions.
- Owner account setup.
- Basic user guide.
- Final QA checklist.

Do not skip incomplete phases.

Do not mark unfinished or unverified modules as complete.

---

## 25. MANDATORY ACCEPTANCE TESTS

The application will be considered complete only after the following tests pass.

### Stock Tests

1. Receive 10 boriyan.
2. Record usage of 2 boriyan.
3. Verify remaining stock equals 8.
4. Record usage of 3 more boriyan.
5. Verify remaining stock equals 5.
6. Attempt to use 6 boriyan.
7. Verify the system rejects the transaction.
8. Verify receiving and usage history remains accurate.
9. Verify different customers and lots have independent stock balances.
10. Verify concurrent usage cannot cause negative stock.

### Billing Tests

1. Enter the six Zara Boys example services.
2. Verify grand total equals Rs. 488,764.
3. Create and finalize a direct invoice.
4. Create multiple daily entries.
5. Generate a consolidated invoice.
6. Attempt to bill the same daily entry again.
7. Verify duplicate billing is prevented.
8. Change a customer's service rate.
9. Verify historical invoices remain unchanged.
10. Verify different rates for the same service are not incorrectly merged.
11. Verify draft invoices do not affect customer ledger balances.

### Payment Tests

1. Finalize an invoice worth Rs. 488,764.
2. Record Rs. 200,000 payment.
3. Verify remaining balance equals Rs. 288,764.
4. Record Rs. 100,000 payment.
5. Verify remaining balance equals Rs. 188,764.
6. Record Rs. 188,764 payment.
7. Verify invoice balance equals zero.
8. Verify invoice status changes to Paid.
9. Test advance payments and customer credits.
10. Verify payment allocation does not double-count ledger credits.
11. Verify payment reversals update all affected financial records correctly.

### Security Tests

1. Unauthorized users cannot open dashboard pages.
2. Unauthorized database requests are rejected.
3. Financial amounts cannot be manipulated through browser requests.
4. Database service-role credentials are not exposed.
5. Users cannot access records belonging to another owner.
6. Public registration is disabled.

### Interface and Export Tests

1. All sidebar links work.
2. All required forms save real database records.
3. All required validation messages work.
4. Mobile invoice creation works.
5. PDF invoice totals match database totals.
6. Multi-page PDFs render correctly.
7. Excel exports match filtered reports.
8. Application builds successfully without TypeScript errors.
9. No critical runtime errors exist.
10. No unfinished placeholder features are presented as working functionality.

---

## 26. OUT-OF-SCOPE FEATURES

Do not implement the following unless explicitly requested:

- Employee payroll.
- Employee attendance.
- Multi-user role management.
- Full ERP system.
- Garment manufacturing management.
- Individual garment barcode tracking.
- E-commerce storefront.
- Point-of-sale retail checkout.
- Supplier purchasing management.
- Stock valuation.
- Profit and loss accounting.
- Full warehouse dispatch management.
- Offline transaction synchronization.
- Automated WhatsApp API messaging.
- Payment gateway integration.
- Tax compliance modules.

Keep the application focused on the agreed billing, basic clothing stock tracking, payments, and customer accounts workflow.

---

## 27. FINAL DEFINITION OF DONE

The completed application must:

- Have a fully functional authenticated owner dashboard.
- Save real customer and brand data.
- Support customer-specific rates.
- Track incoming boriyan and used boriyan.
- Accurately calculate remaining stock.
- Support both daily entries and direct billing.
- Generate consolidated invoices without duplicate billing.
- Generate professional PDF invoices.
- Support full and partial payments.
- Maintain accurate customer ledgers.
- Track outstanding balances.
- Generate accurate business reports.
- Support mobile and desktop devices.
- Use a secure and properly configured database.
- Display M&D Technologies developer branding.
- Include setup and deployment documentation.
- Pass financial, stock, security, and responsive tests.

---

## 28. INITIAL EXECUTION COMMAND

Start by inspecting the current workspace.

Create the project documentation and implementation plan.

Then implement Phase 1 using the approved stack.

If Supabase credentials are not yet available, prepare the database migrations, environment variable template, authentication integration, and all independent application functionality without exposing secrets or inventing credentials.

Use a clearly labeled local development or test environment when required.

Run verification commands after each phase.

Maintain `PROGRESS.md` so future Copilot sessions can resume from the exact implementation state.

Do not stop after generating a plan. Begin actual implementation.

Do not build only the frontend. Implement the backend, database, validation, financial logic, stock tracking, and security.

Prioritize correctness, data integrity, ease of use, maintainability, and professional design.

Build this application as a real commercial software product developed by M&D Technologies.