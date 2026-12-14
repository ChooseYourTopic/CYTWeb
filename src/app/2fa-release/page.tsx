"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";

/**
 * Lost authenticator (VenueTool's flow). Without ?token: ask for the account email and send a
 * confirmation link. With ?token (the emailed link): confirm, which opens a support ticket.
 * Two-factor only changes when support approves the ticket.
 */
export default function TwoFactorReleasePage() {
  const [view, setView] = useState<"form" | "sent" | "confirming" | "confirmed" | "bad-link">("form");
  const [email, setEmail] = useState("");
  const [ticket, setTicket] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token || started.current) return;
    started.current = true;
    setView("confirming");
    cytapi.auth
      .confirmTwoFactorRelease(token)
      .then((r) => {
        setTicket(r.ticket_id);
        setView("confirmed");
      })
      .catch((e) => {
        setView("bad-link");
        setError(
          e instanceof ApiError && e.status === 422
            ? "This link is invalid or has expired."
            : "We couldn't confirm your request right now. Open the link again in a minute.",
        );
      });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await cytapi.auth.requestTwoFactorRelease(email.trim());
      setView("sent");
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "Too many requests. Wait a minute and try again."
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const title = {
    form: "Lost your authenticator?",
    sent: "Check your email",
    confirming: "Confirming your request…",
    confirmed: "Request sent to support",
    "bad-link": "That link didn't work",
  }[view];

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />
      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 text-[14px] text-mut shadow-[0_20px_60px_-30px_#000]">
          <h1 className="mb-2 text-[26px] font-bold tracking-[-0.5px] text-ink">{title}</h1>

          {view === "form" && (
            <form onSubmit={submit}>
              <p>
                Try a recovery code first: the sign-in page accepts those too. If you have none left, enter your
                account email. We&apos;ll send a link to confirm it&apos;s you, then a support agent reviews your
                request and resets your authenticator.
              </p>
              <label htmlFor="email" className="mt-6 block text-[12px] uppercase tracking-wider text-dim">
                Account email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[15px] text-ink outline-none focus:border-[#31384c]"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="cyt-gradient-bg mt-5 w-full rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Sending…" : "Email me a link"}
              </button>
            </form>
          )}
          {view === "sent" && (
            <p>
              If that email belongs to an account with two-factor on, we&apos;ve sent a link. It works for 60
              minutes.
            </p>
          )}
          {view === "confirmed" && (
            <p>
              Your ticket is #{ticket}. Once support resets your authenticator, sign in as usual and set up a new
              one in Settings.
            </p>
          )}
          {view === "bad-link" && (
            <>
              <p>{error}</p>
              <a href="/2fa-release" className="mt-4 inline-block text-brand hover:underline">
                Request a new link
              </a>
            </>
          )}

          <p className="mt-6 text-[13px]">
            <Link href="/signin" className="text-mut transition-colors hover:text-ink">
              ← Back to sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
