# SOW: Topic roles and "ask to join", VenueTool pattern (phase 4), web

| Field | Value |
| --- | --- |
| Date started | 2026-12-14 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both |
| Branch | `feat/vt-topic-access` |
| Status | In review |

## Goal

Phase 4 of `2026-12-14-venuetool-user-management.md`.

## In scope

- Settings → Collaborators (and the admin license console, same component): roles per topic, the
  ask-to-join link, and answering requests. People get a role or hand-picked tabs.
- `/join/[code]`: ask to join, see where the request stands, open the topic once approved.
- Settings lists only topics you own; shared ones could be picked before and then failed.

## Acceptance

- [x] `npm test` 50/50, type check, build.
- [x] Screenshots: `docs/screenshots/topic-access.png`, `ask-to-join.png`.

## Outcome (fill in at merge)
