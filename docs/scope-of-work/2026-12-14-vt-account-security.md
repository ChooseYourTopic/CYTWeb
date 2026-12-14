# SOW: Account security, VenueTool pattern (phase 2), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-14 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both |
| Branch | `feat/vt-account-security` (on top of `feat/google-sign-in`) |
| Status | In review |

## Goal

Phase 2 of `2026-12-14-venuetool-user-management.md`.

## In scope

- `/signin`: authenticator code step for every door (`TwoFactorPrompt`), also at `?step=2fa` for
  emailed sign-in links; "Open this one every time" on the role chooser.
- `/2fa-release`: lost authenticator. Emailed link, then a support ticket.
- Admin support queue: "Reset two-factor" on those tickets.
- Settings: new recovery codes, sign out other devices, "After sign-in, open".
- Fix: recovery codes (11 characters) did not fit the 9-character code box.

## Out of scope

The public delete-account page: waiting for the owner to approve its 30-day promise. It is in
this branch's history (`src/app/delete-account/page.tsx`).

## Acceptance

- [x] `npm test` 39/39, type check, build.
- [x] Screenshots: `docs/screenshots/account-security/screens.png` (API stubbed in the browser).

## Outcome (fill in at merge)
