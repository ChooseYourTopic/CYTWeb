"use client";

import { useState } from "react";
import Link from "next/link";
import { cytapi } from "@/lib/api";

/** Settings → sign out every other browser and device, keeping this one. */
export function SignedInDevices() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function endOthers() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await cytapi.endOtherSessions();
      setMsg({ ok: true, text: "Done. Only this device is signed in." });
    } catch {
      setMsg({ ok: false, text: "Couldn't do that. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={endOthers}
          disabled={busy}
          className="rounded-xl border border-line px-4 py-2 text-[13.5px] font-semibold text-ink disabled:opacity-60"
        >
          {busy ? "Signing out…" : "Sign out other devices"}
        </button>
        {msg && (
          <span role="status" className={`text-[13px] ${msg.ok ? "text-good" : "text-bad"}`}>
            {msg.text}
          </span>
        )}
      </div>
      <p className="mt-3 text-[12.5px] text-dim">
        Want to close your account?{" "}
        <Link href="/delete-account" className="text-brand hover:underline">
          How to delete it
        </Link>
      </p>
    </div>
  );
}
