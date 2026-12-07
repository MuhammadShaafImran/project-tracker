# PR 002 — UI refresh: pastel theme, motion and charts

**Branch:** `feat/ui-refresh` → `master` · **Scope:** presentation only, no schema or API changes

## What changed

The whole workspace now runs on one soft-lavender design system — Plus Jakarta Sans, floating white
cards on a tinted canvas, pastel violet/peach/mint accents, pill navigation and staggered entrance
motion. The dashboards were rearranged around KPI cards and four new dependency-free SVG charts
(donut, grouped bars, smoothed area and radar), and the intern view gained its own hours and task-mix
charts.

## Why

The v1 screens were built on a near-monochrome Notion-style system: functional, but flat and
text-heavy, with no visual answer to "how are the projects actually doing?". This refresh gives the
same data a clearer hierarchy, a warmer identity and at-a-glance trends for both managers and interns.

Closes #

## How it was verified

- [x] `npm run typecheck` — clean
- [x] `npm run build` — succeeds; all 16 routes compile
- [x] Manual check of the affected flow (role: HR) — signed in against the Neon branch; dashboard
      renders KPI cards, portfolio donut, task bars and the team-hours area chart from live data;
      performance page renders the radar profile
- [x] Chart data spot-checked against the table totals (6 projects, 28 tasks, 5 reviews)
- [ ] Narrow-screen and other-role passes — only the 740px browser viewport was inspected; the
      leave, projects, interns, attendance and reports pages inherit tokens but were not re-viewed
- [ ] Desktop 1440px pass — not run

## Access control impact

None. No route, query, server action or `lib/rbac.ts` rule changed. The only data work is aggregate
counting inside the existing dashboard and performance reads, using the same scoped queries.

## Screenshots

- `audit/ui-refresh-dashboard.png` — HR dashboard at 740px (hero, KPI cards)
- `audit/ui-refresh-dashboard-full.png` — full page with the three chart cards, team table and project
  cards
- `audit/ui-refresh-performance.png` — performance score profile radar

## Checklist

- [ ] Matches the Notion design tokens — intentionally replaced. This PR introduces the requested
      lavender/peach/mint palette and Plus Jakarta Sans; tokens live in `app/globals.css` so a future
      theme change is still one file.
- [x] Mutations are server actions and re-check permissions — no mutation touched
- [x] No secrets, tokens or personal data in code or logs
- [x] Docs updated — design tokens documented in `app/globals.css`, PR body stored here
