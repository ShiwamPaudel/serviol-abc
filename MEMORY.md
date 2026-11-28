# Serviol · Project notes

Reference for future work. Setup and deploy steps are in `README.md`.

## Stack

Next.js 16 App Router (Turbopack), React 19, TypeScript strict, Tailwind v4 (tokens in `src/app/globals.css`),
NextAuth v5 credentials with JWT sessions, Turso via `@tursodatabase/serverless`, Resend REST for email,
Aakash SMS, `web-push`, pdfkit (standalone build), recharts (dashboard trend only), Vercel crons.
All business dates are Asia/Kathmandu: use `todayKey()` / `formatDate()` from `src/lib/utils.ts`.

## Data

- Schema: `src/lib/turso/schema.sql`. Every column is `TEXT NOT NULL DEFAULT ''`.
- Adding a column means editing three places: `schema.sql`, `src/types/service.ts`, and the `columns` list in
  `src/lib/turso/service.ts`. Then run `npm run db:migrate`, which adds missing columns automatically.
- `src/lib/turso/service.ts` is the only place SQL is written. Reads are memoised per request only (React
  `cache`); never add a cross-request cache, because route handlers and pages are separate bundles and would
  serve stale rows after a write.
- There is no machines table: a Machine is an `installations` row plus its model and contracts (`MachineID ===
  InstallationID`). Coverage comes from `src/lib/coverage.ts`.

## Access

- Roles: `Admin`, `Viewer` (read-only, sees everything), `Engineer` (own tickets only).
- `src/lib/permissions.ts`: `isAdmin` for writes, `canViewAll` for seeing all data, `canAccessPath` for pages.
- `src/proxy.ts` guards pages using the database-free `src/auth.config.ts`. API routes re-check permissions.
- Passwords are scrypt-hashed (`src/lib/password.ts`; the admin script uses the same format).

## Workflows

- **Closing a ticket.** Report-required service types (everything except General Visit and Breakdown (On-call
  Addressed)) close only by submitting the digital service report: `POST /api/tickets/[id]/report`. It stores
  the report and signature, closes the ticket, then runs `afterTicketClosed` in `src/lib/ticket-lifecycle.ts`
  (PMS completion, follow-up row, admin push) and emails the PDF to the institution's emails. The outcome is kept
  on the report; admins can re-send it.
- **SMS** (`src/lib/sms.ts`). A breakdown ticket created (ticket POST or planner) and a PMS ticket auto-created
  on its due date (cron) each send one SMS, if Settings > SMS is on and that event is on. Every attempt is logged
  in `sms_logs`.
- **Follow-ups.** One row per closed ticket; admins toggle Pending / Done on `/followups`.
- **Service center** (server actions in `src/lib/service-center-actions.ts`). Flow: send to service center →
  tasks (admins assign any engineer; engineers add their own) → mark repaired → deploy. The repair log is built
  by `movementLog` in `src/components/service-center-panel.tsx`.
- **Deletes** (Settings) refuse while records depend on the item: an institution with machines or tickets, a
  model in use, or a machine with tickets or service center history.
- **Engineers** are never deleted. Resigning disables their login and keeps their history.

## Known limits

- Planner tickets activate lazily (on page load or the notification poll), not through a cron.
- PMS generation caps at 100 rows per installation or contract.
- Aakash needs a whitelisted IP. See README.
