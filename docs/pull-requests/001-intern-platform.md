# PR 001 — Intern & Project Management Platform v1

**Branch:** `feat/*` → `main` · **Spec:** `platform-spec.md` · **Design:** Notion system (`DESIGN.md`)

## Summary

Implements the v1 intern management platform end to end: role-based auth, intern records, the
project repository with milestones and derived progress, attendance with check-in/out, leave with
approvals, performance scoring, dashboards, a server-generated PDF completion report, one-way
notifications and a PWA shell.

## Motivation

Intern information and project status lived in Slack threads, with no single view of who is working
on what, how far along it is, or whether attendance and leave were tracked consistently. This
replaces that with one workspace and one source of truth.

## What is included

| Phase | Branch | Scope |
|---|---|---|
| 1 | `chore/project-scaffold` | Next.js 16 + TypeScript, Prisma schema, demo seed, design tokens, Tailwind pipeline |
| 2 | `feat/auth-and-shell` | Credential auth with signed sessions, access matrix, responsive shell, navigation, PWA manifest and service worker |
| 3 | `feat/intern-records` | Intern list with filters, profile page, HR create/edit/status/delete |
| 4 | `feat/projects-tasks` | Project repository, project detail with milestones and tasks, derived progress, pipeline |
| 5 | `feat/attendance-leave` | Check-in/out, hour calculation, missed check-out flags and corrections, leave requests and approvals |
| 6 | `feat/performance-reports` | 1–5 scoring, review history, dashboards, completion report page and PDF endpoint |
| 7 | `feat/notifications` | In-app notifications, Slack/email delivery, idempotent daily scan and cron endpoint |
| 8 | `feat/dashboard` | Role-aware master view and intern home |
| 9 | `docs/readme-and-templates` | README, PR/issue templates |

### Fixes found during review

| Branch | Fix |
|---|---|
| `fix/scope-and-recipients` | CEO no longer sees attendance correction forms; a lead's leave count is scoped to their team; internship-ending alerts now reach project leads |
| `fix/visual-polish` | Brand lockup stacked instead of running together; stat groups two-up on phones and four-up in the intern column; dates no longer wrap mid-value; the cloud preview host is trusted for server actions |

## Access matrix enforced

Every page and every server action re-checks `lib/rbac.ts`:

- **HR** — full read/write, account creation, corrections, overrides.
- **Project lead** — own projects, own team, scoring, leave decisions; paid status hidden.
- **Intern** — own record, own tasks, own attendance and leave, final score only.
- **CEO** — read-only across the workspace.

## Verification

- `npm run typecheck` — clean.
- `npm run build` — succeeds; all application routes compiled.
- Manual HTTP smoke checks with a real session for HR, lead and intern roles.
- Browser pass at 1440×900, 768×1024 and 390×844 over the dashboard, interns, intern detail, projects, project detail, tasks, attendance, leave, performance, reports and notifications. The defects it surfaced are fixed in `fix/visual-polish`.
- `npm run db:seed` — deterministic demo workspace (8 interns, 6 projects, attendance, leave, reviews).

Not verified: Safari and Firefox rendering, screen reader pass, load testing. See "Follow-ups".

## Follow-ups (out of scope for v1)

- Stipend/payroll calculation, certificate generation, configurable rubrics, Slack commands,
  audit logs and SSO are listed as future scope in the specification.
- Switch the datasource to PostgreSQL and add migrations before production traffic.
