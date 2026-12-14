# SOW: Email confirmation and suspending users (phase 5a), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-14 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both |
| Branch | `feat/verify-and-suspend` (on top of `feat/vt-topic-access`) |
| Status | In review |

## Goal

Phase 5, approved on 2026-12-14: "email verification, user suspension, device list, email
invites, view-as and an audit log". This is the first part.

## Rules

- Nobody is locked out over an unconfirmed email. People are reminded in Settings.
- Accounts from before this change behave exactly as before.
- Google will not join an account whose typed email was never confirmed (new sign-ups and
  changed addresses only). The person confirms it or resets the password by email first.
- Suspending needs a reason, signs the person out everywhere and refuses every door, API and AI
  connections included. Lifting it restores their keys. Their topics keep running.
- Never yourself, never the last admin who can sign in. Recorded in the access history.

## Acceptance

- [x] `npm test` 54/54, type check, build. Screenshots: `suspend-users.png`, `confirm-email.png`.

## Outcome (fill in at merge)
