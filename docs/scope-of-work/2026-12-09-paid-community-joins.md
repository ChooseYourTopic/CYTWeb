# SOW: Paid community joins (owner sets the price), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-09 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude |
| Queue row | Q-028 Paid memberships (was Proposed; builds on Q-027) |
| Repos | both (this SOW covers CYTWeb; CYTAPI has its own with the same contract) |
| Branch | `feat/paid-community-joins` |
| PR(s) | CYTWeb (this PR) · CYTAPI companion PR · pricing rename is CYTWeb PR 35 |
| Status | In review |

## Goal

"When a user searches for their community and joins it, they will at that time pay the price
gated by that community." The community owner sets a monthly member price; a member pays it
when they press Join. Stripe stays stubbed during beta (test mode: join succeeds, nothing is
charged). The pricing page rename (Join a community / Builder Plus / Enterprise Access) is
done in PR 35 and is not repeated here.

## In scope (web)

- `/communities/start`: For Business owners can set "Price for members to join" (USD/month,
  blank = free, $1 to $999). For Business card now lists "Charge members a monthly price to
  join" instead of "coming soon". For Fun stays "Members join free".
- `/c/[slug]` side card: "To join" shows Free or `$X/mo`; button reads `Join for $X/mo`; a
  line says it is billed monthly. Join opens Stripe Checkout when billing is live, or joins at
  once with a "Test mode, no card was charged" notice when it's stubbed. `?joined=1` after
  checkout shows a welcome notice.
- About tab: "Price to join" fact for everyone; owner of a For Business community can change
  the price in Settings (new members pay the new price).
- `/communities` tiles and header search results: `$X/mo to join` or `Free to join`.
- `src/lib/communityPrice.ts`: format / parse helpers + jest tests.

## API contract this needs (CYTAPI companion PR)

- `communities.join_price_cents` (unsigned int, default 0). Card + detail JSON include it.
- Plans config gains `paid_joins` (fun false, business true); `/communities/plans` and
  `community.features` expose it. A price above 0 on a plan without it is a 422.
- `POST /me/communities` and `PATCH /communities/{slug}` accept `join_price_cents`
  (0, or 100 to 99900), owner only on PATCH.
- `POST /communities/{slug}/join` returns
  `{ role, status: "active" | "pending_payment", checkout: { url, id, simulated } | null }`.
  Free: joins now, `checkout: null`. Paid + billing stubbed: joins now, `simulated: true`.
  Paid + billing live: Stripe Checkout (subscription, monthly, the community's price,
  success `/c/{slug}?joined=1`, cancel `/c/{slug}`), membership pending until the webhook.
- Pending/canceled memberships don't count as members and can't see private content.

## Out of scope

- Paying owners out (Stripe Connect payouts and the platform's cut). Money lands in the
  ChooseYourTopic Stripe account until that is built.
- Annual or one-time join prices, free trials, coupons.
- Production deploy (needs the user's go-ahead; API migration needs a DB backup first).

## Acceptance

- [x] `tsc --noEmit` clean; `next lint` clean; `jest` 16/16 (4 new)
- [ ] Droplet preview against the API branch: owner sets $9.99 → second account searches,
  opens the community, sees `Join for $9.99/mo`, joins in test mode
- [ ] With Stripe test keys: Checkout → webhook → membership active

## Docs updates

- FEATURES.md, Communities: "Paid memberships" Not built → In review.
- ENHANCEMENT_QUEUE.md: `| Q-028 | Paid community joins: owner sets a monthly member price, member pays at join (Stripe stubbed) | BOTH | P1 | In review | Q-027 | 2026-12-09-paid-community-joins.md |`
- scope-of-work/INDEX.md: `| 2026-12-09 | Paid community joins | [2026-12-09-paid-community-joins.md](2026-12-09-paid-community-joins.md) | Q-028 |`

## Outcome (fill in at merge)

_Pending._
