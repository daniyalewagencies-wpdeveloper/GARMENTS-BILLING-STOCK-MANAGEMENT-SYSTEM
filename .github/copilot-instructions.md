# Repository Instructions

## Project Identity

- Project: Garments Billing & Stock Management System
- Developer: M&D Technologies
- The exact developer credit must be: `Developed by M&D Technologies`
- Never use Zerry Technologies or any other developer brand.

## Source of Truth

- `PROJECT_PROMPT.md` is the primary specification.
- Implement only the active development phase. Phase 1 is the foundation phase.
- Do not mark unimplemented or unverified functionality as complete.
- Keep `PROGRESS.md` and `TESTING_CHECKLIST.md` synchronized with actual implementation status.

## Engineering Rules

- Use Next.js App Router, strict TypeScript, Tailwind CSS, shadcn/ui, Supabase, React Hook Form, Zod, Lucide React, and the additional stack named in `PROJECT_PROMPT.md`.
- Keep server authorization, database mutations, validation, and financial calculations separate from presentation components.
- Every business table must have an `owner_id` and owner-scoped Row Level Security unless it is an explicitly public or system table.
- Unauthenticated users must not access customer, stock, invoice, payment, ledger, or settings data.
- Public registration is prohibited.
- Use PostgreSQL `NUMERIC`/integer minor units for money. Never use JavaScript floating-point arithmetic for financial totals.
- Validate stock availability and all financial mutations in atomic database operations.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code or public environment variables.
- Do not hardcode credentials or production data.
- Do not create fake financial, customer, stock, or invoice records.
- Seed data is allowed only in clearly separated development environments.
- No automated WhatsApp PDF delivery; use a prepared text fallback and manual attachment.

## UI Rules

- Professional enterprise SaaS layout.
- Dark navy sidebar, white or soft-neutral surfaces, professional blue accent.
- English language, PKR currency, `Rs.` prefix, DD MMM YYYY dates, and Asia/Karachi business timezone.
- Responsive at 360px, 390px, 768px, 1024px, and 1440px.
- No fake metrics, placeholder actions, or placeholders presented as working functionality.
- Use accessible keyboard navigation, loading, empty, error, confirmation, and success states.

## Verification

- Run targeted tests, lint, strict TypeScript, and production build after implementation changes.
- Update `PROGRESS.md` with completed, pending, and unverified items.
- Do not silently skip failures.
