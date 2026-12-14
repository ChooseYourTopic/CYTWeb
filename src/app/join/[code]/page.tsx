"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi, type JoinStanding } from "@/lib/api";

/**
 * Where a topic's "ask to join" link leads. Signed-out visitors sign in first and come back.
 * It shows the topic's name and nothing else until the owner approves.
 */
export default function JoinTopicPage({ params }: { params: { code: string } }) {
  const { code } = params;
  const [standing, setStanding] = useState<JoinStanding | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    cytapi.join
      .show(code)
      .then(setStanding)
      .catch((e) => {
        const status = e instanceof ApiError ? e.status : 0;
        if (status === 401) window.location.replace(`/signin?next=${encodeURIComponent(`/join/${code}`)}`);
        else
          setProblem(
            status === 404
              ? "This link no longer works. Ask the topic's owner for a new one."
              : "We couldn't open this link right now. Please try again shortly.",
          );
      });
  }, [code]);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      setStanding(await cytapi.join.ask(code, note.trim()));
    } catch (err) {
      setProblem(
        err instanceof ApiError && err.status === 404
          ? "This link no longer works. Ask the topic's owner for a new one."
          : "We couldn't send your request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />
      <section className="mx-auto mt-16 max-w-md">
        <div className="rounded-2xl border border-line bg-panel p-8 text-[14px] text-mut shadow-[0_20px_60px_-30px_#000]">
          <h1 className="mb-2 break-words text-[26px] font-bold tracking-[-0.5px] text-ink">
            {standing ? `Join ${standing.topic}` : problem ? "Can't open this link" : "Opening…"}
          </h1>
          {problem && (
            <p role="alert" className="text-bad">
              {problem}
            </p>
          )}

          {standing?.status === "member" && (
            <>
              <p>You already have access to this topic.</p>
              <Link
                href={`/topic/${standing.topic_id}`}
                className="cyt-gradient-bg mt-5 block rounded-xl px-6 py-3.5 text-center text-[15px] font-bold text-bg"
              >
                Open it
              </Link>
            </>
          )}
          {standing?.status === "pending" && (
            <p>Your request is with the owner. Once they approve it, the topic shows up on your dashboard.</p>
          )}
          {(standing?.status === "none" || standing?.status === "declined") && (
            <form onSubmit={ask}>
              <p>
                {standing.status === "declined"
                  ? "The owner declined your last request. You can ask again."
                  : "Ask the owner for access. They choose which parts you can open."}
              </p>
              <label htmlFor="note" className="mt-5 block text-[12px] uppercase tracking-wider text-dim">
                Message (optional)
              </label>
              <textarea
                id="note"
                rows={3}
                maxLength={500}
                placeholder="Who you are and why you're asking"
                className="cyt-input mt-2"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                type="submit"
                disabled={busy}
                className="cyt-gradient-bg mt-4 w-full rounded-xl px-6 py-3.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {busy ? "Sending…" : "Ask to join"}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
