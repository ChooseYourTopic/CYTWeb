"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cytapi } from "@/lib/api";

/** Where this browser keeps the code it was given, so a repeat click shows the same one. */
const STORAGE_KEY = "cyt_fast_track_code";

function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * The homepage "+" badge's modal. Deliberately bare: one line and Yes / No. "No"
 * closes it. "Yes" asks the API for a fast track code (one per signed-in user,
 * recorded server-side) and shows it. Its purpose is announced later, so the modal
 * says nothing about what the code is for.
 */
export function FastTrackModal({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const yesRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    yesRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function yes() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const held = readStored();
    try {
      // Always ask the API so a signed-in user gets their account's code (and a code
      // this browser got while signed out is attached to their account).
      const res = await cytapi.fastTrackCode(held ?? undefined);
      try {
        window.localStorage.setItem(STORAGE_KEY, res.code);
      } catch {
        /* private mode: the code still shows */
      }
      setCode(res.code);
    } catch {
      if (held) setCode(held);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the code is selectable */
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fast-track-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-card border border-line bg-panel p-6 text-center shadow-[0_30px_80px_-40px_#000]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="fast-track-title" className="text-lg font-bold text-ink">
          Oh, You clicked it, want more?
        </h2>

        {code ? (
          <div className="mt-5">
            <div className="flex items-center justify-center gap-2">
              <code className="select-all rounded-xl border-2 border-brand2 bg-panel2 px-4 py-3 font-mono text-[22px] font-bold tracking-[3px] text-ink">
                {code}
              </code>
              <button
                type="button"
                onClick={copy}
                aria-label={copied ? "Copied" : "Copy code"}
                className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel2 text-mut hover:border-brand hover:text-ink"
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-line bg-panel2 px-5 py-3 text-[15px] font-bold text-ink hover:border-[#31384c]"
            >
              No
            </button>
            <button
              ref={yesRef}
              type="button"
              onClick={yes}
              disabled={busy}
              aria-busy={busy}
              className="cyt-gradient-bg flex-1 rounded-xl px-5 py-3 text-[15px] font-bold text-bg disabled:opacity-60"
            >
              Yes
            </button>
          </div>
        )}

        {failed && (
          <p role="alert" className="mt-3 text-[13px] text-warn">
            That didn&apos;t work. Try Yes again in a moment.
          </p>
        )}
      </div>
    </div>
  );
}
