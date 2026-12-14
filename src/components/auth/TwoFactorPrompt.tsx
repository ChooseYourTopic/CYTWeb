"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { ApiError, cytapi } from "@/lib/api";
import { SUSPENDED } from "@/lib/oauth";

/**
 * The second step of sign-in for an account with an authenticator. CYTAPI holds the pending
 * sign-in for five minutes; after that the person starts again (onRestart).
 */
export function TwoFactorPrompt({
  onVerified,
  onRestart,
}: {
  onVerified: () => Promise<void>;
  onRestart: (reason: string | null) => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await cytapi.auth.twoFactorChallenge(code.trim());
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 403) return onRestart(SUSPENDED);
      if (status === 401) return onRestart("That took too long. Please sign in again.");
      setError(
        status === 422
          ? "That code didn't match. Use the current code, or a recovery code."
          : status === 429
            ? "Too many wrong codes. Wait 15 minutes and try again."
            : "We couldn't check the code right now. Please try again.",
      );
      setBusy(false);
      return;
    }
    await onVerified();
  }

  return (
    <form onSubmit={submit}>
      <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2">
        <ShieldCheck size={20} className="text-brand" />
      </div>
      <h1 className="text-[26px] font-bold tracking-[-0.5px]">Enter your authenticator code</h1>
      <p className="mt-2 text-[14px] text-mut">
        Open your authenticator app and type the 6-digit code, or use one of your recovery codes.
      </p>
      <label htmlFor="totp" className="mt-6 block text-[12px] uppercase tracking-wider text-dim">
        Code
      </label>
      <input
        id="totp"
        autoFocus
        autoComplete="one-time-code"
        maxLength={11}
        className="mt-2 w-full rounded-xl border border-line bg-panel2 px-4 py-3.5 text-center font-mono text-[20px] tracking-[0.2em] text-ink outline-none focus:border-[#31384c]"
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          setError(null);
        }}
      />
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-bad">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || code.trim().length < 6}
        className="cyt-gradient-bg mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
      >
        {busy ? "Checking…" : "Verify & sign in"}
        {!busy && <ArrowRight size={16} strokeWidth={2.5} />}
      </button>
      <div className="mt-4 flex items-center justify-between text-[13px]">
        <button type="button" onClick={() => onRestart(null)} className="text-mut transition-colors hover:text-ink">
          ← Start over
        </button>
        <Link href="/2fa-release" className="text-brand hover:underline">
          Lost your authenticator?
        </Link>
      </div>
    </form>
  );
}
