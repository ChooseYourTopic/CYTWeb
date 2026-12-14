# SOW: VenueTool's user-management pattern in ChooseYourTopic

| Field | Value |
| --- | --- |
| Date started | 2026-12-14 |
| Requested by | Tracy (TracerFx123) |
| Performed by | Claude (Winslow) |
| Queue row | none — new request |
| Repos | both |
| Branch | phase 1 `feat/google-sign-in`; phase 2 `feat/vt-account-security`; phase 3 `feat/vt-admin-users`; phase 4 `feat/vt-topic-access` |
| PR(s) | Phase 1: CYTAPI #43, CYTWeb #32 · Phase 2: CYTAPI #52, CYTWeb #43 |
| Status | Phases 1 to 3 in review; phase 4 planned |

## Goal

"adopt what we have in full what we have at venuetool as the user management pattern"

Source: VTWEB and VTAPI `main` on 2026-12-14, the website only (not the phone app's device PIN).
Read from code; nothing was tested against the live VenueTool.

## Mapping

"VenueTool" says what is really there today. Several parts have an API but no screen.

| Item | VenueTool | ChooseYourTopic today | Plan |
| --- | --- | --- | --- |
| Sign in / Create account / Phone tabs | Yes | Phone first, links | Phase 1, built |
| Google popup, ask before a new account | Yes | No | Phase 1, built |
| Link / unlink Google | API only | No | Phase 1, built with a screen |
| Forgot password | API only, no page | Yes | Keep CYT's |
| Stay signed in | 30-day cookie, 60-min token, no refresh | 60-min token, 30-day refresh | Keep CYT's, it already lasts 30 days |
| Password change or reset ends other sessions | Yes | Reset ends tokens only; change ends nothing | Phase 2 |
| Sign out everywhere | Side effect only | Logout ends tokens, not other browser sessions | Phase 2, with a button |
| 2FA code at login | API yes, no screen; phone login skips it | Never asked | Phase 2, every door, with a screen |
| New recovery codes | API only | No | Phase 2 |
| Lost authenticator: request a release | Yes, approved by support | No | Phase 2 |
| Delete account | Info page, done by email | No | Page written, waiting for the owner to approve the wording |
| Choose role / venue after login | Yes, remembers last and default | Role chooser, no default | Phase 2, remember a default |
| Admin user list: search and filters | Yes, kept in the URL | List only | Phase 3 |
| Assign / revoke roles with guards | Not above your own access, not yourself, not the last admin | Admin only, no guards | Phase 3 |
| License change | Yes | Yes; also changes the role | Phase 3, same guards |
| Who granted a role | `granted_by` | Not recorded | Phase 3 |
| Scoped access (company, store) | Roles and grants per company | Topic collaborators with modules; community roles | Phase 4, keep CYT's, add the role templates |
| Role editor | Yes | No | Phase 4, per topic |
| Join request approved by support | Yes | No | Phase 4, for topics |
| Workers by location, device PIN | Yes | Not applicable | Skip |

Neither product has: email verification, a list of signed-in devices, email invitations,
suspending a user, "view as", or an audit log. These are not part of "adopt what we have"; they
need their own go-ahead.

## Not copied on purpose

- VenueTool's public sign-up accepts `is_test` with any `role`, including admin.
- Phone and magic-link logins skip 2FA there.
- Adding a worker can grant a role above your own there.

## Phases

1. **Sign-in** (CYTAPI #43, CYTWeb #32): tabs, Google, linking, plus the admin allowlist fix.
2. **Account security:** 2FA at login, end other sessions, sign out everywhere, new recovery
   codes, two-factor release, delete-account page, default role.
3. **Admin users:** search, filters, guarded role and license changes, who changed what.
4. **Topic access:** role templates per topic, join requests.

Each phase is its own pair of PRs. Migrations only add tables or columns. Nothing is merged or
deployed without the owner's go-ahead.

## Acceptance

- [ ] Each phase: API tests, web tests, type check and build pass; screenshots in the web PR.

## Outcome (fill in at merge)
