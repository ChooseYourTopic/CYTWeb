"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { ApiError, cytapi, type CommunityWaitlistSource } from "@/lib/api";

const TOPIC_MAX = 240;

/**
 * "Get early access" form for the Start a community feature. Communities are not
 * built yet, so both homepage buttons open this waitlist instead. Email is the only
 * required field; a repeat sign-up is treated as success by the API.
 */
export function CommunityWaitlistModal({
  source,
  onClose,
}: {
  source: CommunityWaitlistSource;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    emailRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      await cytapi.joinCommunityWaitlist({
        email: value,
        name: name.trim() || undefined,
        topic: topic.trim() || undefined,
        source,
      });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setError("Please check your email address and try again.");
      } else if (err instanceof ApiError && err.status === 429) {
        setError("Too many tries in a row. Please wait a minute and try again.");
      } else {
        setError("We couldn't save your spot just now. Please try again in a moment.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-waitlist-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-card border border-line bg-panel p-6 shadow-[0_30px_80px_-40px_#000]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="community-waitlist-title" className="text-lg font-bold text-ink">
            {done ? "You're on the list" : "Get early access to communities"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-md p-1 text-mut hover:bg-panel2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="text-center">
            <CheckCircle2 aria-hidden size={40} className="mx-auto mb-3 text-good" />
            <p className="text-[14.5px] text-mut">
              Thanks! We&apos;ll email you as soon as you can start a community around your
              topic.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="cyt-gradient-bg mt-5 w-full rounded-xl px-5 py-3 text-[15px] font-bold text-bg"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate={false}>
            {source === "homepage_browse" && (
              <p className="mb-4 rounded-xl border border-line bg-panel2 px-3 py-2 text-[13px] text-mut">
                Browsing communities is coming soon. Join the list and we&apos;ll let you know
                when the first ones open.
              </p>
            )}
            <p className="mb-4 text-[14px] text-mut">
              Communities are on the way. Leave your email and we&apos;ll invite you as soon as
              they open.
            </p>

            <label htmlFor="cw-email" className="mb-1 block text-[13px] font-semibold text-ink">
              Email
            </label>
            <input
              ref={emailRef}
              id="cw-email"
              type="email"
              required
              autoComplete="email"
              maxLength={191}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="cyt-input mb-3"
              placeholder="you@example.com"
            />

            <label htmlFor="cw-name" className="mb-1 block text-[13px] font-semibold text-ink">
              Name <span className="font-normal text-dim">(optional)</span>
            </label>
            <input
              id="cw-name"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="cyt-input mb-3"
            />

            <label htmlFor="cw-topic" className="mb-1 block text-[13px] font-semibold text-ink">
              Your community&apos;s topic or idea <span className="font-normal text-dim">(optional)</span>
            </label>
            <textarea
              id="cw-topic"
              rows={3}
              maxLength={TOPIC_MAX}
              value={topic}
              onChange={(e) => setTopic(e.target.value.slice(0, TOPIC_MAX))}
              className="cyt-input resize-none"
              placeholder="e.g. AI tools for local bakeries"
            />
            <p className="mt-1 text-right text-[11.5px] text-dim">
              {topic.length}/{TOPIC_MAX}
            </p>

            {error && (
              <p role="alert" className="mt-2 text-[13px] text-warn">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !email.trim()}
              className="cyt-gradient-bg mt-4 w-full rounded-xl px-5 py-3 text-[15px] font-bold text-bg disabled:opacity-60"
            >
              {busy ? "Saving…" : "Join the waitlist"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
