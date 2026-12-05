## What changed

<!-- One or two sentences on the outcome, not a file-by-file list. -->

## Why

<!-- The user problem, spec section or issue this addresses. -->

Closes #

## How it was verified

- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] Manual check of the affected flow (role: HR / Lead / Intern / CEO)

## Access control impact

<!-- Does this touch lib/rbac.ts, a server action, or a query that must stay in scope? -->

## Screenshots

<!-- For UI changes. Remove for backend-only work. -->

## Checklist

- [ ] Matches the Notion design tokens (no new colours, radii or type sizes)
- [ ] Mutations are server actions and re-check permissions
- [ ] No secrets, tokens or personal data in code or logs
- [ ] Docs updated when behaviour or configuration changed
