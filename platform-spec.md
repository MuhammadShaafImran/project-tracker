# Intern & Project Management Platform: Product Specification (v1)

## 1. Overview

A custom, mobile-responsive web app (installable as a PWA) that replaces Slack-based information sharing for intern management. It gives HR, Project Leads, the CEO, and interns one place to manage intern records, projects, tasks, attendance, and performance, with a live view of every intern's current state and project progress.

**Problems it solves**
- Intern information and project updates are scattered across Slack threads.
- No single view of who is working on what, and how far along it is.
- Attendance, leave, and performance are not tracked consistently.

## 2. Users and Roles

| Role | Purpose |
|---|---|
| **HR** | Creates accounts, manages intern records, attendance, leave approvals, reports. Full access. |
| **Project Lead** | Manages own projects and tasks, scores their team's performance, approves leave for their team. |
| **Intern** | Updates own tasks, marks attendance, requests leave, views own profile and final scores. |
| **CEO** | Read-only visibility across everything, including dashboards. |

### Access Matrix

| Data | Intern | Project Lead | HR | CEO |
|---|---|---|---|---|
| Own profile and tasks | View/update | n/a | n/a | n/a |
| Other interns' profiles | No | Only their team | Full | View all |
| Paid/unpaid status | Own only | Hidden | Full | View |
| Projects | Only assigned ones | Own projects, full edit | Full | View all |
| Task/progress updates | Update own tasks | Edit all in their projects | View | View |
| Attendance | Mark own | View their team | Full | View |
| Performance scores | See own (final only) | Score their team | Full | View |
| Reports and dashboards | Own only | Team and project | Full | Full |

## 3. v1 Features

### 3.1 Intern Records
- Name, joining date, completion date, tenure (auto-calculated)
- Working hours (hours per week / part-time or full-time)
- Paid / unpaid status
- University, degree, contact info, skills, assigned mentor, emergency contact
- Status: Active, Completed, Terminated/Left
- Records kept permanently after completion

### 3.2 Project Repository
- All projects: Not Started, In Progress, On Hold, Completed
- Fields: title, description, nature (**Research-based** or **Development-based**), type (**Independent** or **Shared**), project lead, start date, expected completion date
- Many-to-many assignment: one intern can work on multiple projects, and one project can have multiple interns

### 3.3 Milestones and Tasks
- Each project has milestones, each with tasks
- Tasks have: title, description, assignee, due date, status (To Do, In Progress, Blocked, Done)
- **Progress is calculated automatically** from completed tasks and milestones
- "Next steps / pipeline" is the list of upcoming tasks and milestones by due date

### 3.4 Attendance
- Interns check in and check out themselves in the app
- Actual hours worked are calculated from check-in/out
- Daily status: Present, Absent, Leave
- Missed check-outs flagged for correction by HR or lead

### 3.5 Leave Management
- Intern submits a leave request (dates, reason)
- Project Lead and/or HR approves or rejects
- Approved leave is reflected automatically in attendance

### 3.6 Performance Scoring
- Project leads score monthly and at project/internship completion
- Scale: 1 to 5 on task quality, timeliness, communication, initiative, and attendance, plus a comment
- Interns see only their final score
- HR sees full history

### 3.7 Dashboards and Reports
- **Master view:** every intern's current state (active projects, task status, progress, attendance this week)
- Project progress overview with expected vs. actual dates
- Interns by status, tenure history, paid vs. unpaid counts
- Attendance and leave summaries
- **Intern completion report (PDF):** tenure, projects completed, attendance summary, performance score

### 3.8 Notifications (one-way, Slack and email)
- Task due soon or overdue
- Project past expected completion date
- Internship ending soon (to HR and lead)
- Attendance missing (no check-in or check-out)
- Leave request submitted / approved / rejected

### 3.9 Platform
- Responsive on desktop and mobile
- PWA: installable, app-like experience, offline-friendly shell
- Login: email and password, optional Google sign-in; HR creates accounts

## 4. Recommended Tech Stack

| Layer | Recommendation | Why |
|---|---|---|
| Frontend and backend | **Next.js** (App Router, TypeScript) | Your preference; one codebase for UI and API |
| Database | **PostgreSQL** | Relational data suits many-to-many projects, tasks, attendance |
| ORM | Prisma or Drizzle | Type-safe queries and migrations |
| Auth | Auth.js (NextAuth) or Better Auth (self-hosted) | Free, no per-user limits, email/password + Google, role-based sessions; fits HR-created accounts |
| Object storage | Cloudflare R2 | 10 GB free, S3-compatible, free egress; for reports, PDFs, attachments, backups |
| UI | Tailwind CSS + shadcn/ui | Fast, consistent, mobile-friendly |
| PWA | Serwist / next-pwa | Service worker and manifest |
| Background jobs | Scheduled jobs (cron) | Reminders and overdue checks |
| Notifications | Slack incoming webhooks / Slack app, email via Resend or SMTP | One-way alerts |
| PDF reports | Server-side PDF generation | Completion reports |
| Hosting | Cloud (e.g. Vercel + managed Postgres, or a single VPS/container host) | Low ops effort. Vercel's free Hobby plan is for non-commercial use, so check terms or use a VPS |

### 4.1 Free-Tier Options (as of late 2026; verify current limits before committing)

At about 10 new interns per year, free tiers should be sufficient for v1.

**Database (PostgreSQL)**

| Provider | Free tier notes |
|---|---|
| **Neon** (recommended) | ~1 GB per project, scales to zero, wakes in milliseconds, short restore window (up to ~6 hours) |
| Supabase | 500 MB, 2 active projects, 1 GB storage, 5 GB bandwidth; **pauses after 1 week of inactivity** |
| Prisma Postgres, Aiven, Raff | Permanent free plans with varying limits; Aiven keeps a single backup |

**Object storage**

| Provider | Free tier notes |
|---|---|
| **Cloudflare R2** (recommended) | 10 GB, 1M write and 10M read operations per month, free egress; no hard spending cap above free tier |
| Backblaze B2 | 10 GB, free egress up to 3x stored data |
| Supabase Storage | 1 GB, convenient if using Supabase |
| Tigris | 5 GB with free egress |

**Authentication**

| Provider | Free tier notes |
|---|---|
| **Auth.js / Better Auth** (recommended) | Open-source, self-hosted, no user limits; hosting, DB and email are your cost |
| Clerk | 50K monthly retained users, best Next.js UI; MFA/passkeys need paid plan |
| Supabase Auth | 50K MAU, bundled with Supabase |
| Firebase Auth / Auth0 / Kinde | 50K / 25K / 10.5K MAU free |

**Recommended free stack:** Neon + Auth.js (or Better Auth) + Cloudflare R2 + Next.js.
**Simplest alternative:** Supabase for database, auth, and storage together (accepting the pausing and 500 MB limits).

**Backup warning:** most free database plans keep no meaningful backups. Schedule regular automated exports of HR data to object storage.

## 5. Data Model (high level)

`User` (role) → `InternProfile` · `Project` · `Milestone` · `Task` · `ProjectAssignment` (intern ↔ project) · `AttendanceRecord` · `LeaveRequest` · `PerformanceReview` · `Notification`

## 6. Limitations (v1)

- No payroll or stipend processing (paid/unpaid is a flag only)
- Slack and email are one-way notifications; no commands or replies from Slack
- No certificate generation (only the completion report)
- No offline attendance check-in (requires connection)
- No automated location or device verification for check-in
- Single company workspace only
- Fixed performance criteria (not configurable by users)
- Free-tier infrastructure has storage, backup, and pausing limits; a paid upgrade may be needed as data grows

## 7. Assumptions

- Current volume is about 10 new interns per year, so performance needs are modest, but the design should handle growth to hundreds of interns and years of history.
- HR creates all accounts; there is no self-signup.
- Hosting is cloud-based unless on-premise is required.
- Working hours are stored per intern as a target; actual hours come from attendance.
- A leave request goes to the intern's project lead first, with HR able to override (to be confirmed).
- All data is retained permanently; deleting is limited to HR.

## 8. Future Scope

- **Stipend and payroll:** calculate from paid status, hours, and attendance
- **Certificates:** auto-generated completion and experience letters
- **Expansion:** full-time employees and other departments, with generalized roles
- **Deeper Slack integration:** slash commands, task updates and check-ins from Slack
- **Configurable performance rubrics** and 360-degree feedback
- **Analytics:** intern-to-hire conversion, skill-based project matching
- **Native mobile app** if PWA proves limiting
- **Audit logs, SSO (Google Workspace / Microsoft), and API access**

## 9. Suggested Delivery Phases

1. **Foundation:** auth, roles, intern profiles, project CRUD
2. **Work tracking:** milestones, tasks, assignments, automatic progress, master dashboard
3. **People ops:** attendance, leave flow, performance scoring
4. **Reports and alerts:** dashboards, PDF reports, Slack/email notifications
5. **Polish:** PWA, mobile refinement, testing, rollout