"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";
import { redirectUri, takePending } from "@/lib/oauth";

/**
 * Google (or another provider) sends the browser back here with ?code&state. Check state
 * against the pending sign-in this tab started, hand code + PKCE verifier + nonce to CYTAPI
 * (which verifies the Google id_token, links or creates the account and sets the session
 * cookies), then finish on /signin exactly like the phone and password doors (?next or the
 * role chooser). Any failure goes back to /signin with a readable reason.
 */
export default function OAuthCallbackPage({ params }: { params: { provider: string } }) {
  const [failed, setFailed] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    // React strict mode runs effects twice in dev; the code is single-use, so run once.
    if (ran.current) return;
    ran.current = true;

    const url = new URL(window.location.href);
    const pending = takePending();
    const back = (code: string) => {
      setFailed(true);
      const q = new URLSearchParams({ oauth_error: code });
      if (pending?.next) q.set("next", pending.next);
      window.location.replace(`/signin?${q.toString()}`);
    };

    const providerError = url.searchParams.get("error");
    if (providerError) return back(providerError === "access_denied" ? "cancelled" : "provider_error");

    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!pending || pending.p !== params.provider || !code || !state || state !== pending.s) {
      return back("state_mismatch");
    }

    cytapi.auth
      .oauthExchange(params.provider, {
        code,
        redirect_uri: redirectUri(window.location.origin, params.provider),
        code_verifier: pending.v,
        nonce: pending.n,
      })
      .then(() => {
        const q = new URLSearchParams({ oauth: "done" });
        if (pending.next) q.set("next", pending.next);
        window.location.replace(`/signin?${q.toString()}`);
      })
      .catch((e: unknown) => {
        // CYTAPI answers {"error":"<code>"} on a refusal; anything else is a generic failure.
        let reason = "sign_in_failed";
        if (e instanceof ApiError && e.status < 500) {
          const m = /"error"\s*:\s*"([a-z_]+)"/.exec(e.message);
          if (m) reason = m[1];
        }
        back(reason);
      });
  }, [params.provider]);

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />
      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 text-center shadow-[0_20px_60px_-30px_#000]">
          <h1 className="text-[22px] font-bold tracking-[-0.5px]">
            {failed ? "Sign-in didn't finish" : "Signing you in…"}
          </h1>
          <p className="mt-2 text-[14px] text-mut">
            {failed ? (
              <Link href="/signin" className="text-brand hover:underline">
                Back to sign in
              </Link>
            ) : (
              "Checking your Google account."
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
