/**
 * @jest-environment node
 */
import { createHash } from "crypto";
import { authorizeUrl, oauthErrorMessage, pkceChallenge, redirectUri, safeNext, type OAuthProvider } from "@/lib/oauth";

const google: OAuthProvider = {
  id: "google",
  label: "Google",
  client_id: "web-client.apps.googleusercontent.com",
  authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  scopes: "openid email profile",
  web: true,
};

describe("oauth helpers", () => {
  it("builds the PKCE S256 challenge as base64url(sha256(verifier))", async () => {
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const expected = createHash("sha256").update(verifier).digest("base64url");
    await expect(pkceChallenge(verifier)).resolves.toBe(expected);
  });

  it("returns to /signin/oauth/<provider> on the current origin", () => {
    expect(redirectUri("https://chooseyourtopic.com/", "google")).toBe(
      "https://chooseyourtopic.com/signin/oauth/google",
    );
  });

  it("sends Google the client id, redirect, state, nonce and PKCE challenge — never a secret", () => {
    const u = new URL(authorizeUrl(google, { s: "state-1", n: "nonce-1" }, "chal", "https://www.chooseyourtopic.com"));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("client_id")).toBe(google.client_id);
    expect(u.searchParams.get("redirect_uri")).toBe("https://www.chooseyourtopic.com/signin/oauth/google");
    expect(u.searchParams.get("response_type")).toBe("code");
    expect(u.searchParams.get("scope")).toBe("openid email profile");
    expect(u.searchParams.get("state")).toBe("state-1");
    expect(u.searchParams.get("nonce")).toBe("nonce-1");
    expect(u.searchParams.get("code_challenge")).toBe("chal");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.has("client_secret")).toBe(false);
  });

  it("keeps only same-site next paths", () => {
    expect(safeNext("/communities/start")).toBe("/communities/start");
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });

  it("explains refusals in plain language", () => {
    expect(oauthErrorMessage(null)).toBeNull();
    expect(oauthErrorMessage("account_exists_unverified_email")).toMatch(/already exists/i);
    expect(oauthErrorMessage("anything_else")).toMatch(/didn't work/i);
  });
});
