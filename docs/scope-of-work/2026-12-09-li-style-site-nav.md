# SOW: LeadInterlink-style site navigation + light mode, web

| Field | Value |
| --- | --- |
| Date started | 2026-12-09 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | New request (add a queue row when docs PR #29 lands) |
| Repos | CYTWeb only (no API change; CYTAPI checked, nothing needed) |
| Branch | `feat/li-style-site-nav` |
| PR(s) | CYTWeb (this PR) |
| Status | In review |

## Goal

"Adopt LeadInterlink style of UI at the top ... for the whole site, the navigation pane with
features and function out of the LeadInterlink project." Keep everything already there, such as
the community tabs (Community, Classroom, Calendar, Members, Leaderboard, About). The user then
chose to bring LeadInterlink's light/dark toggle over in the same PR.

Source: LIWEB `components/Nav.tsx`, `components/ThemeSwitch.tsx`, `lib/theme-bootstrap.ts`.

## In scope

- `SiteHeader` (used by every page that had the old header) becomes two tiers like LI:
  - Top strip: light/dark switch, Leaderboard · Partners · Integrations · Support, then
    Sign in (signed out) or Settings (+ Admin for staff) (signed in).
  - Main bar: logo (to `/`, or `/dashboard` when signed in), How it works · Communities ·
    Pricing · Roadmap · What's new, and a gradient call to action: "Start free"
    (`/signin?mode=register`) signed out, "Open dashboard" signed in.
  - Sticky, full window width even though pages render it inside their centered `<main>`.
  - Current page highlighted (`aria-current`). On phones the links fold into a Menu button.
- `/signin?mode=register` opens straight on the email "Create account" form.
- Light mode: `html[data-theme]` set before paint from localStorage `cyt_theme`
  (`src/lib/theme.ts`, script in `app/layout.tsx`). Dark stays the default for everyone until
  they flip the switch. Light values for every palette token, plus light versions of the
  hard-coded dark tints used across pages (generated list at the end of `globals.css`).
  The chart tooltip now uses the palette tokens.

## Out of scope

- The topic dashboard (`/topic/[id]`), `/refer` and `/settings/ai` never had the site header
  and still don't.
- Saving the theme on the account (LI saves it on the profile). Per browser for now.
- No "Blog" link: CYT has no blog. "Join the waiting list" is replaced by "Start free".

## Notes / risks

- Light mode is new across ~60 pages; some spots built only for dark may still look off.
  Review on the droplet in both modes before deploy.
- Every link from the old header is still in the new one; nothing was removed.

## Update 2026-12-09 (follow-up PR `feat/header-logo-search`)

Tracy, after reviewing the live header: "the logo needs to move up into the left of the header
inline with admin and open button dashboard moves up next to admin on the right, and add a search
box to search topics quickly", and the header should be on every page.

- Logo moves into the top strip (left). "Open dashboard" / "Start free" moves into the top strip,
  right after Settings / Admin.
- Main bar: primary links on the left, a "Search topics" box on the right
  (`HeaderSearch.tsx`): your own topics (signed in) plus public communities, arrow keys + Enter.
- The topic dashboard (`/topic/[id]`) and `/refer` now show the site header too; the topic's own
  controls (view mode, pause, "Your topics") stay just under it. `/settings/ai` and its callback
  are redirect spinners and are left as they are.
