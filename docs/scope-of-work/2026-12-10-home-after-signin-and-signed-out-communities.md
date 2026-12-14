# SOW: Home page after sign-in; signed-out visitors see only a community's top level

| Field | Value |
| --- | --- |
| Date started | 2026-12-10 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude |
| Queue row | new request |
| Repos | both (CYTAPI enforces the community gate) |
| Branch | `feat/business-tools-home-gate` |
| Status | In review |

## Goal

"When logging in the first thing you should see is the home page, unless you are unregistered,
in which case you do not get access to another's community data, just the top level view."
Also: rename "Books" in the menu to "Business Tools" (see Open question).

## In scope (web)

- Sign-in lands on `/` (home) instead of `/dashboard`. The role chooser's first door is now
  "Home". A `?next=` path still wins (e.g. coming back to a community or the start flow).
- The logo always goes to `/` (it went to `/dashboard` when signed in).
- `/c/[slug]` signed out: opens on About (name, description, owner, member count, price).
  Community, Classroom, Calendar, Members and Leaderboard show a "Sign in or create a free
  account" panel instead of content, even for public communities.

## In scope (API, companion PR)

- Community detail: `viewer.can_view_content` is false when signed out.
- Posts, post detail, comments, courses, events, members and leaderboard endpoints return 401
  when signed out. Public card/detail and `/communities` browse stay open (top-level view).

## Open question

- No "Books" label exists in CYTWeb main's header, mobile menu or topic tabs. Waiting on the
  user to say where they see it.

## Acceptance

- [x] `tsc --noEmit` clean; `next lint` clean; `jest` 16/16
- [ ] Live: signed out, `/c/clipping` shows About and sign-in panels; API content calls 401
- [ ] Live: signing in lands on the home page
