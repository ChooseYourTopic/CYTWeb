# SOW: Continue with Google sign-in, web

| Field | Value |
| --- | --- |
| Date started | 2026-12-09 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both (this SOW covers CYTWeb; CYTAPI has its own) |
| Branch | `feat/google-sign-in` |
| PR(s) | CYTWeb (this PR) · CYTAPI companion PR |
| Status | In review |

## Goal

"Add google login to chooseyourtopic.com" and "Chooseyourtopic login system needs to run more
like venuetool flow".

## In scope

- `/signin`: one card with VenueTool's three tabs: Sign in (opens first, `DEFAULT_TAB`),
  Create account, Phone. `?mode=signin|register|phone` opens a specific tab.
- Google's own button and popup on Sign in and Create account (`GoogleButton`, `lib/oauth.ts`).
  Shown only when CYTAPI has a Google client id.
- Signing in with an unknown Google email asks first: create a new account, or choose another
  Google account. No silent accounts.
- Settings → Google sign-in: link or unlink (`GoogleLink`).
- Kept: forgot password, nickname login, country picker, shared-phone account picker, role
  chooser, `?next=`.
- Code defaults, `.env.example` and the README point at the live API, never localhost.

## Out of scope

- The rest of VenueTool's user-management pattern
  (`2026-12-14-venuetool-user-management.md`).
- Production deploy and the Google Cloud Console setup (owner).

## Approach

First built on 2026-12-09 as LeadInterlink's redirect flow; changed on 2026-12-14 to
VenueTool's popup: no redirect page, no client secret, no web environment variable.

## Acceptance

- [x] `npm test` 31/31, `tsc --noEmit`, `next build`; no new lint warnings.
- [x] Screenshots: `docs/screenshots/google-sign-in/before-after.png` and `details.png`
      (API answers stubbed in the browser; Google drew its real button).
- [ ] After deploy with the real client id: the owner signs in with Google and lands in the
      existing account.

## Outcome (fill in at merge)
