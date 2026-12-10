# Project Requirements Summary

This summary is subordinate to `PROJECT_PROMPT.md`, which remains the complete primary specification.

## Product

A secure, responsive commercial garment checking, packing, and processing billing system for a single business owner in Pakistan.

## Core Modules

- Dashboard
- Customers
- Brands and customer-brand associations
- Services and customer-specific rates
- Boriyan stock receiving and usage
- Daily billing entries
- Direct and consolidated invoices
- Payments and allocations
- Customer ledger
- Centralized expense management
- Reports
- Business settings

## Financial Rules

- Currency: PKR, displayed as `Rs.`
- Use precise PostgreSQL and server-side decimal arithmetic.
- Finalized invoices increase customer balance.
- Payments and reversals follow auditable ledger entries.
- Opening balances must be recorded exactly once.
- Draft invoices and unbilled entries do not affect balances.
- The six-service Zara Boys acceptance fixture totals exactly `Rs. 488,764`.
- Centralized expenses must be managed as business records, not scattered across modules.

## Stock Rules

- Track whole boriyan quantities.
- Receiving and usage remain independent from billing quantities.
- Usage cannot exceed available stock and cannot produce negative balances.
- Stock movements are historical transactions, not overwritten quantities.

## Security and UX

- Supabase email/password authentication
- Password reset and logout
- Owner-only protected routes and RLS
- Public registration disabled
- English interface, Asia/Karachi timezone, DD MMM YYYY dates
- Responsive sidebar/drawer layout
- Fast numeric forms, validation, loading, empty, error, and confirmation states

## Branding

The application displays `Developed by M&D Technologies`. Client business branding is independent and takes precedence on business and invoice surfaces.

## Development Boundary

The current user request authorizes local implementation and testing through Phase 7, including payments, ledger, centralized expenses, reports, and approved isolated-environment end-to-end testing. Remote migrations and production deployment remain prohibited without separate explicit approval.

## Client clarification — calculation-first scope (latest)
The main owner workflow is **Quick Bill**: garment/job title, service selection, whole pieces × decimal rate, multiple job sections, bill totals, grand total, save/PDF/print. No actual transfers or online payment integration. The calculation-only statement does not post to the existing optional receivables ledger. The legacy manual payment and ledger modules remain available to preserve earlier requirements. The ten required services are Press, Press one piece packing, Checking, Recheck, Rafoo, Gun wash, Full wash, Press Master packing, Tally, and Alter. Packing and Style are additional labels from the supplied statement; no prices are invented. Monthly employee salary records, deductions, partial recorded salary payments and printable slips are now in scope. Actual recorded salary payments are counted exactly once in centralized expenses. Daily/per-piece wages, attendance, payroll tax, and silent printing are outside this basic implementation unless agreed separately.
