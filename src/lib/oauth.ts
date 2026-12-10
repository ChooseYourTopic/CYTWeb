// "Continue with Google" — browser helpers for the OpenID Connect redirect leg.
//
// Same design as LeadInterlink: CYTAPI owns the provider config and the client SECRET and does
// the code exchange + id_token checks; the web only runs the redirect leg with state + nonce +
// PKCE. One difference: CYT's web talks to CYTAPI from the browser with cookies, so the pending
// sign-in lives in sessionStorage (per tab, per origin) and the callback page posts the code
// to CYTAPI itself, which sets the session cookies directly.

export type OAuthProvider = {
  id: string;
  label: string;
  client_id: string;
  authorization_endpoint: string;
  scopes: string;
  web: boolean;
};

// p = provider, s = state, n = nonce, v = PKCE verifier, next = where to land afterwards.
export type OAuthPending = { p: string; s: string; n: string; v: string; next: string | null; at: number };

const PENDING_KEY = "cyt_oauth_pending";
const PENDING_MS = 10 * 60 * 1000;

export function b64url(bytes: Uint8Array): string {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return b64url(buf);
}

/** PKCE S256 challenge for a verifier. */
export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

/** Only same-site relative paths survive the round trip (no open redirect). */
export function safeNext(raw: string | null | undefined): string | null {
  const v = String(raw ?? "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : null;
}

/**
 * Where Google sends the browser back. Must be listed EXACTLY in the Google OAuth client's
 * "Authorized redirect URIs" for every origin the site is served on (bare, www, app).
 */
export function redirectUri(origin: string, provider: string): string {
  return `${origin.replace(/\/+$/, "")}/signin/oauth/${encodeURIComponent(provider)}`;
}

export function authorizeUrl(
  provider: OAuthProvider,
  pending: Pick<OAuthPending, "s" | "n">,
  challenge: string,
  origin: string,
): string {
  const url = new URL(provider.authorization_endpoint);
  url.searchParams.set("client_id", provider.client_id);
  url.searchParams.set("redirect_uri", redirectUri(origin, provider.id));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", provider.scopes);
  url.searchParams.set("state", pending.s);
  url.searchParams.set("nonce", pending.n);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function savePending(p: OAuthPending): void {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: the callback will report state_mismatch */
  }
}

/** Read AND clear the pending sign-in (single use). Expired or missing → null. */
export function takePending(): OAuthPending | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    const v = raw ? (JSON.parse(raw) as OAuthPending) : null;
    if (v && typeof v.at === "number" && Date.now() - v.at < PENDING_MS) return v;
  } catch {
    /* fall through */
  }
  return null;
}

/** Start the redirect to the provider's consent screen. */
export async function startOAuth(provider: OAuthProvider, next: string | null): Promise<void> {
  const pending: OAuthPending = {
    p: provider.id,
    s: randomToken(),
    n: randomToken(),
    v: randomToken(48),
    next: safeNext(next),
    at: Date.now(),
  };
  const challenge = await pkceChallenge(pending.v);
  savePending(pending);
  window.location.assign(authorizeUrl(provider, pending, challenge, window.location.origin));
}

/** Plain-language message for an error code from the provider or CYTAPI. */
export function oauthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "cancelled":
      return "Google sign-in was cancelled.";
    case "account_exists_unverified_email":
      return "An account with this email already exists. Sign in with your phone or password instead.";
    case "email_not_verified":
      return "Your Google email isn't verified yet, so we can't use it to sign in.";
    case "signup_disabled":
      return "No ChooseYourTopic account uses this Google email. Sign in with your phone first.";
    case "provider_unavailable":
      return "Google sign-in isn't available right now. Use your phone instead.";
    case "state_mismatch":
      return "That sign-in link expired. Please try Continue with Google again.";
    default:
      return "Google sign-in didn't work. Please try again, or use your phone.";
  }
}
