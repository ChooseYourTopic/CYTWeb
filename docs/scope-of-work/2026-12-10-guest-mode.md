# SOW: "Continue as Guest" + one licensing matrix

| Field | Value |
| --- | --- |
| Date started | 2026-12-10 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | Q-031 (new request) |
| Repos | both (CYTWeb UI; CYTAPI tests only) |
| Branch | `feat/guest-mode` |
| Status | In review |

## Goal

"On https://chooseyourtopic.com/communities/start add a 'Continue as Guest' long button, allowing
the user to navigate the portal, gated by licensing."

## What changed

- `src/lib/access.ts`: tiers `guest < standard < expert < support < admin` (guest added below the
  existing license types), `FEATURE_MIN_TIER` matrix, `can()`, `tierOf(me)`, guest flag helpers,
  shared same-site `?next=` check.
- `/signin` (where `/communities/start` sends signed-out visitors): full-width **Continue as Guest**
  button under the sign-in card. It sets the guest flag and returns to `?next=` (or home). Signing
  in later clears the flag and still honours `?next=`.
- `/communities/start` as a guest: plans are visible; choosing one shows a lock with
  **Sign in / upgrade to unlock** instead of bouncing to sign-in.
- `GuestGate` page wrapper: dashboard, settings, leaderboard and partners show the lock prompt to a
  guest instead of redirecting (unchanged for everyone else).
- Community page: the signed-out tab lock uses the same `LockedNotice`.
- Header: "Guest" badge + "Exit guest" while browsing as a guest.

## Matrix (change in `src/lib/access.ts`)

| Feature | Minimum tier |
| --- | --- |
| Home, Communities browse, community About, Pricing, Roadmap, What's new, How it works | guest |
| Start a topic from the home page | guest (the API accepts anonymous topic starts today) |
| Community posts/classroom/calendar/members/leaderboard, join, post, start a community | standard |
| Leaderboard, Partners, Dashboard, Settings, Billing | standard |
| Expert view | expert |
| Support desk | support |
| Admin portal | admin |

## Server side

A guest has no session, so the API already refuses every write and private read. CYTAPI
`GuestAccessTest` pins this (public reads 200; community content 401; create/join/post/settings/
courses/events 401; `/me`, `/me/topics`, `/me/communities`, `/leaderboard`, `/subscription` 401).

## Acceptance

- [x] jest 27/27 (new `access.test.ts` matrix/tier/next tests, `GuestGate.test.tsx`)
- [x] tsc clean, lint no new warnings, `next build` OK
- [x] Local run: sign-in → Continue as Guest → back on /communities/start with plans + lock;
  /dashboard locked; community tabs locked; screenshots in `docs/screenshots/guest-mode/`
- [ ] Deploy after owner approval

## Open question

Starting a topic is left open to guests to match today's anonymous behaviour; set
`start_topic: "standard"` (and gate the API's `onboarding/topic`) if it should need an account.
