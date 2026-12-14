"use client";

import { useState } from "react";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { cytapi, type MeProfile } from "@/lib/api";
import { oauthErrorMessage, oauthRefusal } from "@/lib/oauth";

/**
 * Settings → Google sign-in: link a Google account to this one (any Google account, so a
 * phone-only account works too), or unlink it.
 */
export function GoogleLink({ me }: { me: MeProfile }) {
  const [linked, setLinked] = useState(me.identities?.find((i) => i.provider === "google") ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      setMsg({ ok: true, text: await action() });
    } catch (e) {
      const { error } = oauthRefusal(e);
      setMsg({ ok: false, text: error ? oauthErrorMessage(error) : "Couldn't save. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {linked ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="break-all text-[14px] text-ink">Linked: {linked.email ?? "Google account"}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await cytapi.googleLink.unlink();
                setLinked(null);
                return "Google unlinked.";
              })
            }
            className="rounded-xl border border-line px-4 py-2 text-[13.5px] font-semibold text-ink disabled:opacity-60"
          >
            Unlink
          </button>
        </div>
      ) : (
        <GoogleButton
          text="continue_with"
          whenOff={<p className="text-[13px] text-dim">Google sign-in isn&apos;t available yet.</p>}
          onCredential={(idToken) =>
            run(async () => {
              setLinked(await cytapi.googleLink.link(idToken));
              return "Google linked. You can now sign in with it.";
            })
          }
        />
      )}
      {msg && (
        <p role="status" className={`mt-3 text-[13px] ${msg.ok ? "text-good" : "text-bad"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
