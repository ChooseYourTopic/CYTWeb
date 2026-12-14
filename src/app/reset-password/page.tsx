"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";

type State = "loading" | "form" | "done" | "invalid";

/**
 * Reset password from the emailed link: /reset-password?token=… → new password +
 * confirm → POST /auth/password/reset. On success the user signs in again (every
 * device is signed out by the reset).
 */
export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [state, setState] = useState<State>("loading");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(t);
    setState(t ? "form" : "invalid");
  }, []);

  async function submit() {
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await cytapi.auth.resetPassword(token, password, confirm);
      setState("done");
    } catch (e) {
      if (e instanceof ApiError && e.message.includes("invalid_or_expired_token")) {
        setState("invalid");
      } else if (e instanceof ApiError && e.status === 429) {
        setError("Too many attempts. Wait a minute and try again.");
      } else if (e instanceof ApiError && e.status === 422) {
        setError("That password can't be used. Use 8 to 200 characters.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 pr-12 text-[15px] text-ink outline-none placeholder:text-dim focus:border-[#31384c]";

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />

      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 shadow-[0_20px_60px_-30px_#000]">
          {state === "loading" ? (
            <p className="text-[14px] text-mut">Loading…</p>
          ) : state === "done" ? (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <ShieldCheck size={20} className="text-good" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">Password updated</h1>
              <p className="mt-2 text-[14px] text-mut">
                Your new password is set. For your security you&apos;ve been signed out
                everywhere. Sign in with your new password.
              </p>
              <Link
                href="/signin"
                className="cyt-gradient-bg mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg"
              >
                Sign in
                <ArrowRight size={16} strokeWidth={2.5} />
              </Link>
            </>
          ) : state === "invalid" ? (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <ShieldAlert size={20} className="text-bad" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">Link expired</h1>
              <p className="mt-2 text-[14px] text-mut">
                This reset link is invalid or has expired. Links work once and last 60
                minutes. Request a new one.
              </p>
              <Link
                href="/forgot-password"
                className="cyt-gradient-bg mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg"
              >
                Send a new link
                <ArrowRight size={16} strokeWidth={2.5} />
              </Link>
              <div className="mt-4 text-[13px]">
                <Link href="/signin" className="text-mut transition-colors hover:text-ink">
                  ← Back to sign in
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
                <KeyRound size={20} className="text-brand" />
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.5px]">Choose a new password</h1>
              <p className="mt-2 text-[14px] text-mut">Use at least 8 characters.</p>

              <label className="mt-6 block text-[12px] uppercase tracking-wider text-dim">
                New password
              </label>
              <div className="relative mt-2">
                <input
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  className={inputClass}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}
                  aria-pressed={show}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center text-dim transition-colors hover:text-ink"
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <label className="mt-4 block text-[12px] uppercase tracking-wider text-dim">
                Confirm new password
              </label>
              <input
                type={show ? "text" : "password"}
                autoComplete="new-password"
                className={`mt-2 ${inputClass}`}
                placeholder="••••••••"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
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
                {busy ? "Saving…" : "Set new password"}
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
