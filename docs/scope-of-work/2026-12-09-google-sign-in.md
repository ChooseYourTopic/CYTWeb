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

Add "Sign in with Google" to chooseyourtopic.com, working the same way it does in
LeadInterlink, without changing phone/SMS sign-in.

## In scope

- `/signin`: a "Continue with Google" button above the phone form and on the email
  log-in / create-account form, with an "or" divider. It only appears when CYTAPI reports
  Google as configured (`GET /api/v1/auth/oauth/providers`), so nothing changes until the
  API side is switched on.
- `src/lib/oauth.ts`: the redirect leg (state, nonce, PKCE S256 held in `sessionStorage`
  for 10 minutes, single use), same-site `next` only, plain-language error messages.
- `/signin/oauth/[provider]`: Google's return address. Checks `state`, posts `code` +
  `code_verifier` + `nonce` + `redirect_uri` (+ referral code) to
  `POST /api/v1/auth/oauth/google/exchange`; CYTAPI sets the session cookies. Then
  `/signin?oauth=done` finishes like the other doors (`?next` or the role chooser);
  failures land on `/signin?oauth_error=<code>` with a readable message.
- `cytapi.auth.oauthProviders` / `cytapi.auth.oauthExchange` in `src/lib/api.ts`.
- Tests: `src/lib/__tests__/oauth.test.ts`, `src/components/__tests__/OAuthButtons.test.tsx`.

## Out of scope

- "Link Google" in Settings for a signed-in account (follow-up).
- Google One Tap / native apps.
- Production deploy and the Google Cloud Console setup (owner).

## Approach

Mirrors LeadInterlink (LIWEB `lib/oauth.ts`, `OAuthButtons`, `/api/auth/oauth/[provider]/…`):
the provider list and client id come from the API, the client secret never reaches the web,
the API does the code exchange and token checks. CYT's web calls CYTAPI from the browser
with cookies (no server-side session of its own), so the pending sign-in sits in
`sessionStorage` and the callback is a client page instead of LIWEB's route handlers.
No new web environment variable: the Google client id is served by CYTAPI.

Google only accepts registered return addresses, so each origin the site is served on needs
`<origin>/signin/oauth/google` in the OAuth client (LeadInterlink hit `redirect_uri_mismatch`
on its www address). Register bare, www and app.

## Acceptance

- [x] `npm test`: 29/29 (8 suites; 2 new; after merging main, 2026-12-14).
- [x] `next lint`: no new warnings (one existing warning in `leaderboard/page.tsx`).
- [x] `tsc --noEmit` clean; `next build` succeeds (`/signin/oauth/[provider]` added).
- [x] Local check against a stub API: button shows when Google is configured, hidden when not;
      a bad return (`?code&state` with no pending sign-in) lands on `/signin` with
      "That sign-in link expired…". Screenshot: `docs/screenshots/google-sign-in/signin.jpg`.
- [ ] After the CYTAPI PR is deployed and the Google client is set up: sign in with Google
      as the owner and confirm it opens the existing account.

## Outcome (fill in at merge)

