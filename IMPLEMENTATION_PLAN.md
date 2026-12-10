> Historical development record. Current live database and release status is in `DATABASE-INTEGRATION-STATUS.md`; deployment instructions are in `PRODUCTION-DEPLOYMENT.md`. Do not replay old migrations.

# Implementation Plan

## Project

Garments Billing & Stock Management System, developed by M&D Technologies.

`PROJECT_PROMPT.md` is the controlling requirement specification. This plan divides that specification into eight sequential phases. A later phase must not begin until the current phase is implemented and independently verified.

## Technology and Architecture

- Next.js App Router
- Strict TypeScript
- Tailwind CSS and shadcn/ui
- Supabase PostgreSQL, Auth, and Row Level Security
- Server Actions or Route Handlers for mutations
- React Hook Form and Zod
- Lucide React
- Recharts, React PDF, ExcelJS, Vitest, and Playwright in later phases
- PWA support
- Vercel-compatible deployment

Currency is PKR, display is `Rs.`, timezone is `Asia/Karachi`, dates use `DD MMM YYYY`, and application language is English.

## Phase 1 - Foundation

**Dependencies:** None. Workspace initialized and environment available.

**Tasks:**

- Initialize Next.js in the workspace with TypeScript and App Router.
- Configure Tailwind CSS and shadcn/ui.
- Install and configure Lucide React and baseline quality tools.
- Create auth and dashboard route groups.
- Build the responsive sidebar, mobile navigation, application header, and developer branding.
- Configure Supabase browser and server clients.
- Create environment variable template and setup documentation.
- Create Phase 1 SQL migrations for profiles, business settings, document sequences, audit logs, and foundation RLS helpers.
- Provision initial owner only through Supabase, with public registration disabled.
- Implement login, password reset, logout, session handling, and protected server routes.
- Add a no-credential mode that clearly reports missing configuration without exposing secrets.

**Acceptance Criteria:**

- Application builds and passes lint and strict TypeScript checks.
- Login and password reset connect to Supabase when configured.
- Protected routes reject unauthenticated requests on the server.
- Public registration is not available.
- The responsive shell and navigation render professionally.
- M&D Technologies branding appears in login, sidebar, and settings/about surfaces.
- Business branding remains separate from developer branding.
- Supabase secrets are absent from source and browser bundles.
- At least the foundation migrations run successfully against a configured Supabase project.

**Exit Gate:** Foundation verified. Phase 2 does not start.

## Phase 2 - Master Data

**Dependencies:** Phase 1 auth, owner identity, settings foundation, Supabase migrations.

**Tasks:** Customer and brand CRUD, customer-brand associations, services, customer-specific rates, search, filtering, and server-side validation.

**Acceptance Criteria:** Real records persist; associations are enforced; owner isolation works; historical rate snapshots remain independent.

## Phase 3 - Stock Management

**Dependencies:** Phase 2 customers, brands, associations.

**Tasks:** Receiving, lot IDs, usage, remaining stock, history, filters, exports, adjustment/reversal workflows, atomic availability checks.

**Acceptance Criteria:** All stock acceptance tests pass, including independent lots and concurrent usage protection.

## Phase 4 - Billing Engine

**Dependencies:** Phases 2 and 3.

**Tasks:** Daily entries, direct invoices, consolidated invoices, server-side calculations, invoice sequencing, lifecycle, database duplicate-billing prevention, PDF generation.

**Acceptance Criteria:** Rs. 488,764 acceptance test passes exactly; daily entries cannot be billed twice; draft invoices have no ledger effect.

## Phase 5 - Payments and Ledger

**Dependencies:** Finalized invoice and customer data foundations from Phases 2 and 4.

**Tasks:** Payment recording, allocations, advances, credit, reversals, opening balances, running ledger, outstanding balances, receipts, centralized expense management.

**Acceptance Criteria:** Payment acceptance test produces exact balances; ledger reconciliation passes; allocations and reversals are atomic and non-duplicating.

## Phase 6 - Dashboard and Reports

**Dependencies:** Phases 2-5 data and transaction history.

**Tasks:** Real dashboard metrics and charts, period filters, recent activity, stock summaries, all required reports, PDF/Excel/print exports, business settings.

**Acceptance Criteria:** Every metric derives from database records; cumulative stock/balances are unaffected by period filters; exports match on-screen filters.

## Phase 7 - Testing and Optimization

**Dependencies:** Phases 2-6 complete.

**Tasks:** Unit, integration, E2E, security, responsive, financial, stock, and PDF testing; performance and build optimization.

**Acceptance Criteria:** Mandatory acceptance tests pass or are explicitly documented as blocked by missing credentials/dependencies.

## Phase 8 - Delivery Preparation

**Dependencies:** Phase 7 pass.

**Tasks:** Environment and deployment docs, Supabase setup, owner provisioning, backup/restore procedure, user guide, final QA and delivery package.

**Acceptance Criteria:** Setup instructions are reproducible; deployment is ready but not performed until authorized; final status is accurate.

## Stop Rules

- Stop after the last phase explicitly approved by the user. The current request authorizes local implementation and testing through Phases 5–7, including approved isolated-environment integration; no remote migration or production deployment is authorized without separate explicit approval.
- Do not present later modules as implemented merely because routes or UI placeholders exist.
- Do not modify `PROJECT_PROMPT.md` without approval.
