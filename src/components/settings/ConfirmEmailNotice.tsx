"use client";

import { useState } from "react";
import { ApiError, cytapi, type MeProfile } from "@/lib/api";

/** A reminder, never a block: the account works the same until the email is confirmed. */
export function ConfirmEmailNotice({ me }: { me: MeProfile }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  // `email_verified` is missing while an older API answers: say nothing then.
  if (!me.email || me.email_verified !== false) return null;

  async function send() {
    setState("sending");
    setError(null);
    try {
      await cytapi.sendEmailVerification();
      setState("sent");
    } catch (e) {
      setState("idle");
      setError(
        e instanceof ApiError && e.status === 429
          ? "We just sent one. Wait a minute before asking for another."
          : "We couldn't send the email. Please try again.",
      );
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel2 px-4 py-3 text-[13.5px] text-mut">
      {state === "sent" ? (
        <p role="status">
          We sent a link to <span className="break-all text-ink">{me.email}</span>. It works for 48 hours.
        </p>
      ) : (
        <>
          <p className="min-w-[200px] flex-1">
            Confirm <span className="break-all text-ink">{me.email}</span> so you can always get back into your
            account.
          </p>
          <button
            type="button"
            onClick={send}
            disabled={state === "sending"}
            className="rounded-xl border border-line bg-panel px-3 py-1.5 text-[13px] font-semibold text-ink disabled:opacity-60"
          >
            {state === "sending" ? "Sending…" : "Email me a link"}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-[13px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
