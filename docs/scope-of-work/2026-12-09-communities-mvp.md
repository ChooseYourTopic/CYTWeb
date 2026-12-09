# SOW: Communities MVP (Skool-style), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-09 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | Q-027 (new request; builds on Q-026) |
| Repos | both (this SOW covers CYTWeb; CYTAPI has its own) |
| Branch | `feat/communities-mvp` |
| PR(s) | CYTWeb (this PR) · CYTAPI companion PR |
| Status | In review |

## Goal

"Build the workflows out using the market research and keep it simple like Skool does. Login,
For Fun and For Business options, $8.99 per month or $59.99 per month." Plus two sample
communities (clipping, fantasy sports tracking).

Market research used: vault note `chooseyourtopic/research-skool-leveragelab-2026-12-09.md`
(WINSLOWPRIME). Ideas taken from it: one simple tab bar (Community, Classroom, Calendar, Members,
Leaderboard, About), pinned "start here" + rules posts, a fixed course order, levels from likes,
categories for posts, a weekly call on the calendar, honest pricing with no hidden tiers.

## In scope

- `/communities/start`: sign in (signed-out visitors go to `/signin?next=…` and come back) →
  pick a plan (For Fun $8.99/mo, For Business $59.99/mo) → details (name, URL with live
  availability check, description, topic, optional cover image link, public/private) → Stripe
  Checkout. `?resume=<slug>` reopens checkout for an unpaid community.
- `/c/[slug]`: tabs Community (categories, composer, likes, comments, pin for moderators, delete),
  Classroom (courses → lessons with text + video link; admins add), Calendar (upcoming/recent;
  admins add), Members (Business owners assign admin/moderator), Leaderboard (levels 1-9 from
  likes received), About (description, facts, Settings for admins, analytics on Business).
  Side card with Join / Sign in to join / Leave. Welcome banner after checkout; "Finish payment"
  banner for an unpaid community.
- `/communities`: browse public communities with search; "Your communities" when signed in.
- Header: "Communities" link (signed in and out; nav now wraps on small screens).
- Homepage: "Start a community" → `/communities/start`, "Browse communities" → `/communities`,
  example card links the two live samples. The waitlist modal is no longer used (endpoint kept).
- Sign-in: honours a same-site `?next=` path after login.

## Out of scope

- Paid memberships (owners charging members): shown as "coming soon" on the Business card.
- Image upload (cover is an https link for now), notifications, DMs, search inside a community.
- Production deploy.

## Plan differences (change in CYTAPI `config/communities.php`)

| | For Fun $8.99/mo | For Business $59.99/mo |
| --- | --- | --- |
| Tabs | All | All |
| Public / private | Yes | Yes |
| Courses | Up to 3 | Unlimited |
| Admins / moderators | Owner only | Owner can assign |
| Member analytics | No | Yes |
| Link a CYT topic to the Classroom | No | Yes |
| Paid memberships | No | Coming soon |

## Acceptance

- [x] `tsc --noEmit` clean; `next lint` no new warnings; `jest` 12/12; `next build` OK
- [x] Local end-to-end against the API branch (SQLite, mock Stripe): signed-out start →
  sign in → back to plan → details → community live → first post
- [x] Screenshots in `docs/screenshots/communities/`
- [ ] Staging with Stripe TEST prices: real Checkout → webhook → community activates

## Docs updates (pending docs PR #29)

- FEATURES.md, new "Communities" table: start flow (Live), community page tabs (Live), browse (Live),
  paid memberships (Not built).
- ENHANCEMENT_QUEUE.md: `| Q-027 | Communities MVP: For Fun / For Business plans, community page, browse, samples | BOTH | P1 | In review | Q-026 | 2026-12-09-communities-mvp.md |`
  and new rows `Q-028 Paid memberships (Stripe Connect)`, `Q-029 Cover image upload`,
  `Q-030 Community notifications (email on reply/mention)`, all Proposed.
- scope-of-work/INDEX.md: `| 2026-12-09 | Communities MVP | [2026-12-09-communities-mvp.md](2026-12-09-communities-mvp.md) | Q-027 |`

## Outcome (fill in at merge)

_Pending._
