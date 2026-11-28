# Serviol · Project notes

Reference for future work. Setup and deploy steps are in `README.md`.

## Stack

Next.js 16 App Router (Turbopack), React 19, TypeScript strict, Tailwind v4 (tokens in `src/app/globals.css`),
NextAuth v5 credentials with JWT sessions, Turso via `@tursodatabase/serverless`, Resend REST for email,
Aakash SMS, `web-push`, pdfkit (standalone build), recharts (dashboard trend only), Vercel crons.
All business dates are Asia/Kathmandu: use `todayKey()` / `formatDate()` from `src/lib/utils.ts`.
Dates are stored as AD `YYYY-MM-DD` always. Display follows Settings > Calendar (AD or BS):
- `src/lib/calendar-mode.ts` holds the org-wide mode. `auth()` in `src/auth.ts` loads it per request
  (`loadCalendarMode` in `src/lib/settings.ts`), cron routes call it directly, and `<CalendarModeSync>` in the
  app shell sets it in the browser. So any code path that formats dates must run after `auth()` or
  `loadCalendarMode()`.
- Format with `formatDate`, `formatDateTime`, `formatDayShort` or `formatDayLong` (`src/lib/utils.ts`), never with raw
  `Intl.DateTimeFormat`. Take dates with `<DateInput>` (`src/components/ui/date-input.tsx`), never
  `<input type="date">`; it submits AD in both modes.
- BS conversion is `src/lib/nepali-date.ts` (timezone-free, using nepali-date-converter's month table, 2000-2090 BS).
  It matches `bikram-sambat` on every day from 1944 to 2033. Libraries disagree from 2084 BS (mid-2027)
  onwards, because those calendars aren't officially published yet. Update the package when they are.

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
  Addressed)) close only with a service report. Settings > Service reports switches two methods on or off
  (`reportMethods()`; at least one always stays on):
  - Digital: `POST /api/tickets/[id]/report`. The form is `src/components/service-report-form.tsx`, with both
    signatures; structured fields go in `service_reports.Details` as JSON (`src/lib/report-details.ts`).
  - Upload: `POST /api/tickets/[id]/report/upload` (multipart; photos compressed in the browser; 8 files and 4 MB
    total, the Vercel body limit). Files are stored in Turso as base64 chunks (`service_report_files`,
    `service_report_file_chunks`) and served at `/api/tickets/[id]/report/files/[fileId]`. To move to object storage,
    change only `createReportFile`, `reportFiles` and `reportFileContent` in `src/lib/turso/service.ts`.
  - Both go through `closeTicketWithReport` in `src/lib/ticket-lifecycle.ts`: number assigned, ticket closed, logged,
    `afterTicketClosed` run, and the PDF or uploaded files emailed. Admins can re-send the email.
- **Report numbers** (`ReportNo`, shown as "00012") come from the `report.lastNo` counter in `app_settings`, which
  only increases, so deleted reports never free a number. A unique index guards against duplicates.
- **Report PDF** (`src/lib/service-report-pdf.ts`) is a bordered A4 form headed by Settings > Organization
  (`orgDetails()`). A typical report fits on one page; long text flows onto page 2.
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

## Forms

- `src/components/ui/combobox.tsx`: a searchable dropdown that only commits listed values. `pinned` options (like
  "Others") always stay last.
- Province/District come from `src/lib/nepal.ts` (7 provinces, 77 districts), and `parseCustomerInput` validates
  them. Departments come from `src/lib/departments.ts` through `<DepartmentField>`; choosing "Others" asks for a typed name.
- Settings is one route per tab under `src/app/(app)/settings/*`, sharing `layout.tsx` and `access.ts`.
- `EMAIL_TEST_TO` redirects every email to one address (Resend's sandbox only delivers to the account owner).

## Theme

- The colour tokens are CSS variables in `src/app/globals.css`, with `:root` for light and `[data-theme="dark"]` for
  dark, mapped into Tailwind through `@theme inline`. Use only the token classes (`bg-surface`, `text-fg-2`,
  `bg-brand`, `text-on-brand`, `bg-sidebar`...), never fixed palette colours. For one-off styling, use the `dark:`
  variant (it is tied to `data-theme`).
- The theme is per device (localStorage `serviol-theme`: light, dark or system). `themeBootScript` in `src/lib/theme.ts`
  sets it in `<head>` before paint. The picker is `<ThemeChoice>`, in Settings > Appearance and on Profile.
- The sidebar is always navy with `serviol-logo-white.png`. Elsewhere, the colour logo shows in light mode and the
  white one in dark mode. Signature pads stay white in both themes, because the ink is dark.

## Known limits

- Planner tickets activate lazily (on page load or the notification poll), not through a cron.
- PMS generation caps at 100 rows per installation or contract.
- Aakash needs a whitelisted IP. See README.
