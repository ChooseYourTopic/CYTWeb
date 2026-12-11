"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, MailCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";

const SENT_MESSAGE = "If an account exists for that email, we've sent a reset link.";

/**
 * Forgot password: enter an email → POST /auth/password/forgot. The API answers
 * the same way whether or not the account exists, and so does this page.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill from the sign-in form (?email=) when the user already typed one.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("email");
    if (q) setEmail(q);
  }, []);

  async function submit() {
    setError(null);
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter the email address on your account.");
      return;
    }
    setBusy(true);
    try {
      await cytapi.auth.forgotPassword(value);
      setSent(true);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 429
          ? "Too many requests. Wait a minute and try again."
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />

      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 shadow-[0_20px_60px_-30px_#000]">
          {sent ? (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <MailCheck size={20} className="text-good" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">Check your email</h1>
              <p className="mt-2 text-[14px] text-mut">{SENT_MESSAGE}</p>
              <p className="mt-2 text-[13px] text-dim">
                The link expires in 60 minutes. Didn&apos;t get it? Check your spam folder
                or try again.
              </p>
              <Link
                href="/signin"
                className="cyt-gradient-bg mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg"
              >
                Back to sign in
                <ArrowRight size={16} strokeWidth={2.5} />
              </Link>
              <div className="mt-4 text-center text-[13px]">
                <button
                  onClick={() => setSent(false)}
                  className="text-mut transition-colors hover:text-ink"
                >
                  Send another link
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <KeyRound size={20} className="text-brand" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">Forgot your password?</h1>
              <p className="mt-2 text-[14px] text-mut">
                Enter your account email and we&apos;ll send you a link to choose a new
                password.
              </p>

              <label className="mt-6 block text-[12px] uppercase tracking-wider text-dim">
                Email
              </label>
              <input
                type="email"
                autoComplete="email"
                className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
              />
              {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}

              <button
                onClick={submit}
                disabled={busy}
                className="cyt-gradient-bg mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Sending…" : "Send reset link"}
                {!busy && <ArrowRight size={16} strokeWidth={2.5} />}
              </button>

              <div className="mt-4 text-[13px]">
                <Link href="/signin" className="text-mut transition-colors hover:text-ink">
                  ← Back to sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
