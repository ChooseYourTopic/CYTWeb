# SOW: Homepage "Start a community" section + early-access waitlist

| Field | Value |
| --- | --- |
| Date started | 2026-12-09 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | Q-026 (new request) |
| Repos | both (this SOW covers CYTWeb; CYTAPI has its own) |
| Branch | `feat/start-community-waitlist` |
| PR(s) | CYTWeb (this PR) · CYTAPI companion PR (endpoint) |
| Status | In review |

## Goal

Add a "Start a community around your topic" band at the top of the chooseyourtopic.com homepage,
matching the approved mockup. Communities are not built yet, so the buttons open a short
"get early access" form that is saved through the API.

## In scope

- `src/components/community/StartCommunitySection.tsx`: two-column section under `<SiteHeader />`
  (stacks below 860px): headline, lead text, four perks, "Start a community" + "Browse communities"
  buttons, and an example community preview card (SVG cover, tabs, neutral stats, Join button,
  "Example community" caption).
- `src/components/community/CommunityDivider.tsx`: gradient wavy-line divider with a centered
  badge, `role="separator"`.
- `src/components/community/CommunityWaitlistModal.tsx`: email (required), name (optional),
  topic/idea (optional, max 240), success state "You're on the list", friendly errors
  (422 / 429 / other). "Browse communities" opens the same form with a "coming soon" note.
- `src/lib/api.ts`: `cytapi.joinCommunityWaitlist()` → `POST /community-waitlist`.
- `src/app/page.tsx`: section + divider inserted above the existing hero; the hero is unchanged.
- Jest tests for the section and modal.

## Out of scope

- Any real community feature (feeds, classroom, calendar, members, leaderboard).
- Admin view or export of the waitlist (follow-up).
- Production deploy.

## Approach

Pure client components using the existing Tailwind tokens (`bg`, `panel`, `panel2`, `line`, `ink`,
`mut`, `dim`, `brand`, `brand2`, `good`, `warn`) and the `cyt-gradient-*` helpers. The preview card
shows no member counts: its stats are "5 Spaces / Live Calls / Free To join" and it is labelled
as an example. The form posts through the shared `client` (X-API-Key) to the new CYTAPI endpoint.

## Acceptance

- [x] `npx tsc --noEmit` clean
- [x] `next lint`: no new warnings (two pre-existing warnings in `leaderboard/page.tsx`)
- [x] `jest`: 13/13 pass (4 new)
- [x] `next build` succeeds
- [x] Visual check at desktop (1280) and mobile (375) widths against the mockup; modal opens
- [ ] After the CYTAPI endpoint is deployed: a real sign-up from staging lands in `community_waitlist`

## Docs updates (pending the docs PR)

`docs/product/FEATURES.md`, `ENHANCEMENT_QUEUE.md` and `docs/scope-of-work/INDEX.md` exist only on
the unmerged `docs/product-source-of-truth` branch (PR #29), so this branch is based on `main`
and adds just this SOW. Once PR #29 merges, add:

- FEATURES.md, Getting started table:
  `| Community waitlist (landing /) | "Start a community" band above the hero; early-access form (email, name, topic) | Partial (waitlist only; communities not built) |`
- ENHANCEMENT_QUEUE.md, Open table:
  `| Q-026 | Homepage "Start a community" section + early-access waitlist (POST /community-waitlist) | BOTH | P2 | In review | | 2026-12-09-start-community-waitlist.md |`
- scope-of-work/INDEX.md, top row:
  `| 2026-12-09 | Homepage "Start a community" section + early-access waitlist | [2026-12-09-start-community-waitlist.md](2026-12-09-start-community-waitlist.md) | Q-026 |`

## Outcome (fill in at merge)

_Pending._ Follow-ups to queue: admin view/export of waitlist sign-ups; the real community feature.
