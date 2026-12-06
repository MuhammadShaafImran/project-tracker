# Teams

A mobile-responsive Next.js app (installable as a PWA) that replaces Slack-based information
sharing for intern management. HR, project leads, the CEO and interns share one place for intern
records, projects, milestones, tasks, attendance, leave, performance and reports.

Built to the product specification in [`platform-spec.md`](platform-spec.md) and styled with the
soft-lavender design system in `app/globals.css` — pastel violet/peach/mint accents, Plus Jakarta
Sans, floating white cards on a tinted canvas, pill navigation and staggered entrance motion.

## Features

| Area | What it does |
|---|---|
| Intern records | Profile, joining/completion dates, tenure (auto), hours per week, engagement, paid flag, mentor, emergency contact, skills, status. Records are retained after completion. |
| Project repository | Research/development, independent/shared, lead, start and expected dates, many-to-many intern assignment. |
| Milestones & tasks | Tasks under milestones with assignee, due date and status; project progress is computed from completed tasks; the "next steps" pipeline is ordered by due date. |
| Attendance | Interns check in and out; hours derive from the pair; missed check-outs are flagged for HR/lead correction; approved leave writes attendance rows. |
| Leave | Intern requests, lead decides first, HR can override, status reflects into attendance. |
| Performance | 1–5 scores on task quality, timeliness, communication, initiative and attendance, with a comment. Interns only see the final review; HR sees the full history. |
| Reports | Master view of every intern, interns by status, paid vs unpaid, tenure, attendance summaries, expected vs actual project dates and a per-intern completion report as a server-rendered PDF. |
| Notifications | In-app notifications plus optional Slack webhook and Resend email for due/overdue tasks, overdue projects, internships ending soon and missing attendance. |
| Platform | Role-based access, email/password sessions, responsive layout, installable PWA with an offline fallback page. |

## Getting started

Requires Node 20+ (developed on Node 24) and npm.

```bash
cp .env.example .env          # then set AUTH_SECRET
npm install
npm run db:push               # create the schema on DATABASE_URL
npm run db:seed               # demo workspace: 8 interns, 6 projects
npm run dev                   # http://localhost:3000
```

The database is PostgreSQL; point `DATABASE_URL` at a Neon branch (or any Postgres instance).
For a throwaway local database, change the datasource `provider` to `"sqlite"` and use
`file:./dev.db`; the schema is portable (enums are stored as strings).

Generated completion-report PDFs are also archived in S3-compatible object storage — Neon Object
Storage in development and deployment. Set the `AWS_*` variables from your Neon branch and the
bucket name in `S3_BUCKET`; without them the app runs normally and simply does not keep copies.

### Demo accounts

Every demo account uses the password `Passw0rd!`.

| Role | Email | What they see |
|---|---|---|
| HR | `hr@company.com` | Everything, plus account creation and corrections |
| CEO | `ceo@company.com` | Read-only across the workspace |
| Project lead | `priya@company.com` | Own projects, own team, scoring and leave approvals |
| Project lead | `marcus@company.com` | Same, for the data team |
| Intern | `sara@company.com` | Own record, tasks, attendance, leave, final score |

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | `prisma generate` then a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | TypeScript, no emit |
| `npm run db:push` | Apply the Prisma schema |
| `npm run db:seed` | Seed the demo workspace |
| `npm run db:reset` | Drop, recreate and reseed |

## Architecture

```
app/
  (app)/                 authenticated shell: dashboard, interns, projects,
                         tasks, attendance, leave, performance, reports, notifications
  actions/               server actions (auth, interns, projects, attendance, leave, reviews, notifications)
  api/cron/notifications scheduled reminder pass
  api/reports/intern/[id]/pdf   server-rendered completion report
  login/                 credential sign-in
  manifest.ts            PWA manifest
components/              shell, forms, primitives, icons
lib/                     db, auth, rbac, data loaders, progress, notifications, PDF
prisma/                  schema and seed
public/                  service worker and icons
```

- **Rendering.** Server components for every page; mutations are server actions with
  `revalidatePath`. No client-side data fetching, so the access rules never run in the browser.
- **Auth.** Email + password (bcrypt) with an HMAC-signed, http-only session cookie. Sessions are
  verified and the user reloaded on every request.
- **Access control.** `lib/rbac.ts` encodes the specification's access matrix. It is applied in
  pages *and* re-checked inside every server action, so a hand-crafted request cannot widen scope.
- **Progress.** `lib/progress.ts` derives milestone and project progress from task state; nothing is
  stored. Expected vs actual dates drive the on-track/overdue badges.
- **Notifications.** `lib/notify.ts` stores every notification in-app and best-effort posts to Slack
  and Resend when configured. `lib/jobs.ts` is the idempotent daily scan.
- **PDF.** `lib/pdf.ts` builds the completion report with `pdf-lib` — no headless browser needed.

## Scheduled reminders

```
POST /api/cron/notifications
Authorization: Bearer $CRON_SECRET
```

Or use **Run reminder scan** on the Notifications page as HR. The scan is idempotent per day: it
skips a notification it already created today.

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string (Neon branch) |
| `AUTH_SECRET` | yes in production | HMAC key for session cookies (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_APP_URL` | no | Public base URL |
| `CRON_SECRET` | no | Bearer token for the cron endpoint |
| `SLACK_WEBHOOK_URL` | no | Slack incoming webhook for alerts |
| `RESEND_API_KEY`, `NOTIFICATION_EMAIL_FROM` | no | Email delivery of alerts |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | no | Neon Object Storage credentials for the report archive |
| `S3_BUCKET` | no | Bucket for archived reports (default `intern-platform`) |

## Production notes

- Set a strong `AUTH_SECRET`; the app falls back to an insecure development secret otherwise.
- Move to managed PostgreSQL before real volume. Free tiers on Neon/R2 are enough for the expected
  ten interns a year, but free database plans keep no meaningful backups — schedule exports.
- `npm run build` runs `prisma generate`; run migrations against the production database before
  starting the server.
- HTTPS is assumed (the session cookie is `secure` in production).

## v1 limitations

No payroll or stipend processing (paid/unpaid is a flag only), one-way notifications only, no
certificate generation (the completion report is the deliverable), no offline attendance check-in,
no location or device verification, a single company workspace, fixed performance criteria, and
free-tier infrastructure limits. See `platform-spec.md` §6 for the full list.

## Git workflow

Work follows trunk-based development with short-lived branches:

- `main` — releasable history.
- `feat/*`, `fix/*`, `chore/*`, `docs/*` — one concern per branch.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), present tense, scoped by area.
- Branches merge with `--no-ff` so each feature keeps its merge commit.
- PR descriptions follow `.github/PULL_REQUEST_TEMPLATE.md`; issues use the templates in
  `.github/ISSUE_TEMPLATE/`.
