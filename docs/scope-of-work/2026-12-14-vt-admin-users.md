# SOW: Admin user management, VenueTool pattern (phase 3), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-14 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both |
| Branch | `feat/vt-admin-users` (on top of `feat/vt-account-security`) |
| Status | In review |

## Goal

Phase 3 of CYTWeb `docs/scope-of-work/2026-12-14-venuetool-user-management.md`.

## In scope

- Admin portal → Users: search, role and license filters kept in the URL, pages.
- Changing access asks first; your own row is locked; refusals are explained.
- "History" on each person: who changed what, and when.

## Out of scope

Suspending sign-in, invites, "view as" (in neither product), topic access (phase 4).

## Acceptance

- [x] `npm test` 44/44, type check, build. Screenshot: `docs/screenshots/admin-users.png`.

## Outcome (fill in at merge)
