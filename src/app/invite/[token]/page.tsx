"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";

/**
 * Where an emailed topic invitation leads. Visitors without a session sign in or create an
 * account first and come back here; accepting opens the topic.
 */
export default function InvitePage({ params }: { params: { token: string } }) {
  const { token } = params;
  const [invite, setInvite] = useState<{ topic: string; invited_by: string | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function explain(e: unknown) {
    setProblem(
      e instanceof ApiError && e.status === 404
        ? "This invitation was already used, was cancelled or has expired. Ask for a new one."
        : "Something went wrong. Please try again shortly.",
    );
  }

  useEffect(() => {
    cytapi.invites
      .show(token)
      .then(setInvite)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          // Most invited people are new, so open on "Create account".
          window.location.replace(`/signin?mode=register&next=${encodeURIComponent(`/invite/${token}`)}`);
        } else explain(e);
      });
  }, [token]);

  async function accept() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const { topic_id } = await cytapi.invites.accept(token);
      window.location.href = `/topic/${topic_id}`;
    } catch (e) {
      explain(e);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />
      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 text-[14px] text-mut shadow-[0_20px_60px_-30px_#000]">
          <h1 className="mb-2 break-words text-[26px] font-bold tracking-[-0.5px] text-ink">
            {invite ? `Join ${invite.topic}` : problem ? "Can't open this invitation" : "Opening…"}
          </h1>
          {invite && <p>{invite.invited_by ?? "Someone"} invited you to this topic.</p>}
          {problem && (
            <p role="alert" className="mt-2 text-bad">
              {problem}
            </p>
          )}
          {invite && (
            <button
              type="button"
              onClick={accept}
              disabled={busy}
              className="cyt-gradient-bg mt-5 w-full rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
            >
              {busy ? "Opening…" : "Accept and open"}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
