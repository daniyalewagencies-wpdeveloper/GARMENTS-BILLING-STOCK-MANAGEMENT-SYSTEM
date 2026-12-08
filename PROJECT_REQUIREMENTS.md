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

The current user request authorizes work through Phase 4 only. Centralized expense management remains a required later-phase feature; do not begin Phase 5 until separately approved.
