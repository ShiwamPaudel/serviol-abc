# Serviol

Service operations for ABC Institution: tickets, machines, PMS, service center, engineers, attendance, digital service reports and follow-up calls.

Next.js 16 · Turso · NextAuth · Resend · Aakash SMS · installable PWA.

## Setup

```bash
npm install
cp .env.example .env.local      # fill in the values
npm run db:migrate              # creates or updates tables; safe to re-run
ADMIN_PASSWORD='...' npm run db:create-admin   # admin@abc.local by default
npm run dev
```

## Deploy (Vercel)

1. Import the repository and add every key from `.env.example` under Settings > Environment Variables.
2. Crons in `vercel.json` run at 9:00 AM NPT (PMS tickets and PMS SMS) and 7:00 PM NPT (daily report email). Vercel sends `CRON_SECRET` automatically.
3. Email: verify your domain in Resend and set `EMAIL_FROM` to an address on it. The shared `onboarding@resend.dev` sender only delivers to the Resend account owner. Until then, set `EMAIL_TEST_TO` to that owner address: every email goes there, with the intended recipients in the subject.
4. SMS: Aakash only accepts requests from whitelisted IPs. Vercel functions do not have a fixed IP, so use Vercel Static IPs or a small proxy with a fixed IP and point `AAKASH_SMS_URL` at it.

## Service reports

Settings > Service reports controls how engineers close tickets. They can fill and sign a digital report in the
app, upload photos or a PDF of the paper report, or use either one if both are on. Every report gets a sequential
number. Fill in Settings > Organization: it is printed at the top of each report.

## Calendar

Settings > Calendar switches every date between English (AD) and Nepali (BS). This covers screens, date pickers,
the planner, PDFs, emails and SMS. Stored dates are always AD, so switching is safe at any time.

## Roles

| Role | Can |
| --- | --- |
| Admin | Everything |
| Viewer | See every page and record, change nothing |
| Engineer | Their own tickets, service reports, service center tasks, attendance and leave |

## Scripts

`npm run dev | build | start | lint | typecheck | db:migrate | db:create-admin`
