"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Copy,
  Check,
  KeyRound,
  Smartphone,
  X,
} from "lucide-react";
import {
  cytapi,
  ApiError,
  totpChallenge,
  type TwoFactorStatus,
} from "@/lib/api";

/* ------------------------------- primitives ------------------------------- */

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* ignore */
        }
      }}
      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-panel2 px-3 py-2 text-[13px] text-mut transition-colors hover:text-ink"
    >
      {copied ? <Check size={14} className="text-good" /> : <Copy size={14} />}
      {copied ? "Copied" : label}
    </button>
  );
}

function CodeInput({
  value,
  onChange,
  onSubmit,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}) {
  return (
    <input
      inputMode="numeric"
      autoComplete="one-time-code"
      className="cyt-input text-center font-mono text-[18px] tracking-[0.4em]"
      placeholder="000000"
      maxLength={11}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9A-Za-z-]/g, ""))}
      onKeyDown={(e) => {
        if (e.key === "Enter") onSubmit();
      }}
    />
  );
}

/** Recovery codes, shown once. */
function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-line bg-panel2 p-3 font-mono text-[13px] text-ink">
        {codes.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <CopyButton value={codes.join("\n")} label="Copy codes" />
        <button
          onClick={onDone}
          className="cyt-gradient-bg flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg"
        >
          I&apos;ve saved them
        </button>
      </div>
    </>
  );
}

/* ------------------------------- enroll flow ------------------------------ */

/**
 * Set up an authenticator app: enroll (secret + QR) → confirm a code → one-time
 * recovery codes → done. Used both from Settings and from the admin enrollment
 * step-up.
 */
export function EnrollFlow({ onDone }: { onDone: () => void }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const begin = useCallback(async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await cytapi.twoFactor.enroll();
      setSecret(r.secret);
      setUri(r.otpauth_uri);
    } catch {
      setErr("Couldn't start enrollment. Please try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    begin();
  }, [begin]);

  async function confirm() {
    if (busy || code.trim().length < 6) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await cytapi.twoFactor.confirm(code.trim());
      setRecovery(r.recovery_codes);
    } catch (e) {
      setErr(
        e instanceof ApiError && e.status === 422
          ? "That code didn't match — enter the current 6-digit code."
          : "Couldn't confirm. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Recovery codes shown once — the last step before done.
  if (recovery) {
    return (
      <div>
        <div className="flex items-center gap-2 text-[14px] font-semibold text-good">
          <ShieldCheck size={16} /> Two-factor is on
        </div>
        <p className="mt-2 text-[13px] text-mut">
          Save these recovery codes somewhere safe. Each works once if you lose
          your authenticator — this is the only time they&apos;re shown.
        </p>
        <RecoveryCodes codes={recovery} onDone={onDone} />
      </div>
    );
  }

  return (
    <div>
      {busy && !uri ? (
        <div className="flex items-center gap-2 py-4 text-[13px] text-mut">
          <Loader2 size={15} className="animate-spin" /> Preparing your secret…
        </div>
      ) : uri && secret ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-xl border border-line bg-white p-3">
              <QRCodeSVG value={uri} size={168} level="M" />
            </div>
            <span className="flex items-center gap-1 text-[11px] text-dim">
              <Smartphone size={12} /> Scan in your authenticator app
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-mut">
              Scan the QR with Google Authenticator, 1Password, Authy, or similar.
              Can&apos;t scan? Enter this key by hand:
            </p>
            <div className="mt-2 flex gap-2">
              <input
                className="cyt-input font-mono text-[12px]"
                value={secret}
                readOnly
              />
              <CopyButton value={secret} />
            </div>
            <div className="mt-4">
              <span className="mb-1 block text-[12px] uppercase tracking-wider text-dim">
                Enter the 6-digit code to turn it on
              </span>
              <div className="flex gap-2">
                <CodeInput
                  value={code}
                  onChange={setCode}
                  onSubmit={confirm}
                  disabled={busy}
                />
                <button
                  onClick={confirm}
                  disabled={busy || code.trim().length < 6}
                  className="cyt-gradient-bg flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg disabled:opacity-60"
                >
                  {busy ? <Loader2 size={15} className="animate-spin" /> : null}
                  Verify & enable
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={begin}
          className="cyt-gradient-bg flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg"
        >
          Start setup
        </button>
      )}
      {err && <p className="mt-3 text-[13px] text-bad">{err}</p>}
    </div>
  );
}

/* ------------------------------- verify form ------------------------------ */

/** Prove the second factor for this session (admin step-up). */
export function VerifyForm({ onVerified }: { onVerified: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    if (busy || code.trim().length < 6) return;
    setBusy(true);
    setErr(null);
    try {
      await cytapi.twoFactor.verify(code.trim());
      onVerified();
    } catch (e) {
      setErr(
        e instanceof ApiError && e.status === 422
          ? "That code didn't match. Use the current code, or a recovery code."
          : "Couldn't verify. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="mb-1 block text-[12px] uppercase tracking-wider text-dim">
        Authenticator code
      </span>
      <div className="flex gap-2">
        <CodeInput value={code} onChange={setCode} onSubmit={submit} disabled={busy} />
        <button
          onClick={submit}
          disabled={busy || code.trim().length < 6}
          className="cyt-gradient-bg flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg disabled:opacity-60"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : null}
          Verify
        </button>
      </div>
      <p className="mt-2 text-[12px] text-dim">
        Enter the 6-digit code from your authenticator, or one of your recovery
        codes.
      </p>
      {err && <p className="mt-3 text-[13px] text-bad">{err}</p>}
    </div>
  );
}

/* --------------------------- settings management -------------------------- */

/** Full lifecycle 2FA card for the Settings page: status → enroll / disable. */
export function TwoFactorCard() {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  // Both need a code first: turning two-factor off, or replacing the recovery codes.
  const [asking, setAsking] = useState<"off" | "codes" | null>(null);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await cytapi.twoFactor.status());
    } catch {
      /* fail soft */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmWithCode() {
    if (busy || code.trim().length < 6) return;
    setBusy(true);
    setMsg(null);
    try {
      if (asking === "codes") {
        setNewCodes((await cytapi.twoFactor.newRecoveryCodes(code.trim())).recovery_codes);
      } else {
        await cytapi.twoFactor.disable(code.trim());
        setMsg({ ok: true, text: "Two-factor turned off." });
      }
      setAsking(null);
      setCode("");
      await load();
    } catch (e) {
      setMsg({
        ok: false,
        text:
          e instanceof ApiError && e.status === 422
            ? "That code didn't match — enter a current or recovery code."
            : "That didn't work. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  const enabled = status?.enabled ?? false;

  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <ShieldCheck size={16} className="text-brand" /> Two-factor authentication
      </div>
      <p className="mt-1 text-[13px] text-mut">
        An authenticator-app code on top of your login. Once it&apos;s on, we ask for a
        code every time you sign in.
      </p>

      <div className="mt-4">
        {loading ? (
          <div className="flex items-center gap-2 text-[13px] text-mut">
            <Loader2 size={15} className="animate-spin" /> Checking status…
          </div>
        ) : enabled ? (
          <div>
            <div className="flex items-center gap-2 rounded-xl border border-[#1f3d2e] bg-[#0e1c16] px-3 py-2 text-[13px] text-good">
              <ShieldCheck size={14} /> On ·{" "}
              {status?.recovery_codes_remaining ?? 0} recovery codes left
            </div>
            {newCodes ? (
              <div className="mt-3">
                <p className="text-[13px] text-mut">
                  Save these now; they won&apos;t be shown again. Your old codes no longer work.
                </p>
                <RecoveryCodes codes={newCodes} onDone={() => setNewCodes(null)} />
              </div>
            ) : asking ? (
              <div className="mt-3">
                <span className="mb-1 block text-[12px] uppercase tracking-wider text-dim">
                  {asking === "off" ? "Enter a code to turn it off" : "Enter a code to get new recovery codes"}
                </span>
                <div className="flex gap-2">
                  <CodeInput
                    value={code}
                    onChange={setCode}
                    onSubmit={confirmWithCode}
                    disabled={busy}
                  />
                  <button
                    onClick={confirmWithCode}
                    disabled={busy || code.trim().length < 6}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold disabled:opacity-60 ${
                      asking === "off" ? "border border-[#3d1f1f] bg-[#1c0e0e] text-bad" : "cyt-gradient-bg text-bg"
                    }`}
                  >
                    {busy ? <Loader2 size={15} className="animate-spin" /> : null}
                    {asking === "off" ? "Turn off" : "Get new codes"}
                  </button>
                </div>
                <button
                  onClick={() => {
                    setAsking(null);
                    setCode("");
                  }}
                  className="mt-2 text-[12px] text-dim hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => setAsking("codes")}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-panel2 px-3 py-1.5 text-[13px] font-semibold text-mut transition-colors hover:text-ink"
                >
                  <KeyRound size={14} /> New recovery codes
                </button>
                <button
                  onClick={() => setAsking("off")}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-panel2 px-3 py-1.5 text-[13px] font-semibold text-mut transition-colors hover:text-bad"
                >
                  <ShieldAlert size={14} /> Turn off two-factor
                </button>
              </div>
            )}
          </div>
        ) : enrolling ? (
          <EnrollFlow
            onDone={() => {
              setEnrolling(false);
              setMsg({ ok: true, text: "Two-factor is on." });
              load();
            }}
          />
        ) : (
          <button
            onClick={() => setEnrolling(true)}
            className="cyt-gradient-bg flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-bold text-bg"
          >
            <KeyRound size={15} /> Set up two-factor
          </button>
        )}
      </div>

      {msg && (
        <p className={`mt-3 text-[13px] ${msg.ok ? "text-good" : "text-bad"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

/* ------------------------------- admin gate ------------------------------- */

/**
 * The admin step-up screen. When admin routes demand two-factor, this stands in
 * front of the portal: enroll an authenticator (first time) or verify a code
 * (this session), then clears back to the portal.
 */
export function AdminTwoFactorChallenge({
  kind,
  onCleared,
}: {
  kind: "enroll" | "verify";
  onCleared: () => void;
}) {
  return (
    <div className="mx-auto mt-16 max-w-[560px] rounded-2xl border border-line bg-panel p-6">
      <div className="flex items-center gap-2 text-[18px] font-bold text-ink">
        <ShieldAlert size={20} className="text-brand" />
        {kind === "enroll" ? "Set up two-factor to continue" : "Verify to continue"}
      </div>
      <p className="mt-1.5 text-[13.5px] text-mut">
        {kind === "enroll"
          ? "The admin portal requires an authenticator app. Set one up now — it takes about a minute."
          : "For your security, confirm a code from your authenticator app to open the admin portal."}
      </p>
      <div className="mt-5">
        {kind === "enroll" ? (
          <EnrollFlow onDone={onCleared} />
        ) : (
          <VerifyForm onVerified={onCleared} />
        )}
      </div>
    </div>
  );
}

/* --------------------------- reusable step-up gate ------------------------ */

/** Raised by the step-up guard when the user dismisses the challenge instead of
 * clearing it — callers can swallow this to distinguish a cancel from a failure. */
export const STEP_UP_CANCELLED = "step_up_cancelled";

/**
 * A generic, dismissable two-factor STEP-UP modal — the front-end half of the
 * `stepup.totp` gate. Stands in front of any key ISSUE/REVEAL action: enroll an
 * authenticator (first time) or verify a code (this session), then the guarded
 * action retries automatically. Not bound to any one key type — the multi-key +
 * AI-provider hub reuses this exact modal.
 */
export function StepUpModal({
  kind,
  onCleared,
  onClose,
}: {
  kind: "enroll" | "verify";
  onCleared: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-[560px] rounded-2xl border border-line bg-panel p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-[16px] font-bold text-ink">
            <ShieldAlert size={18} className="text-brand" />
            {kind === "enroll"
              ? "Set up two-factor to reveal a key"
              : "Verify to reveal a key"}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-mut transition-colors hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mt-1.5 text-[13.5px] text-mut">
          {kind === "enroll"
            ? "Revealing an API key requires an authenticator app. Set one up now — it takes about a minute, then your key is shown."
            : "For your security, confirm a code from your authenticator app before the key is shown."}
        </p>
        <div className="mt-5">
          {kind === "enroll" ? (
            <EnrollFlow onDone={onCleared} />
          ) : (
            <VerifyForm onVerified={onCleared} />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Wrap any secret-revealing action in a fresh-2FA step-up. `guard(fn)` runs `fn`;
 * if the API answers with a 2FA challenge (403 totp_enrollment_required /
 * totp_required), it shows {@link StepUpModal}, waits for the user to clear it,
 * then retries `fn` once and resolves with its result. Dismissing the modal
 * rejects with an Error whose message is {@link STEP_UP_CANCELLED}. Render the
 * returned `modal` somewhere in the component.
 *
 * Generic by design: bridge keys use it today; the coming multi-key + AI-provider
 * hub can guard its own issue/reveal calls with the same hook.
 */
export function useStepUpGuard() {
  const [challenge, setChallenge] = useState<"enroll" | "verify" | null>(null);
  const pending = useRef<{
    retry: () => Promise<unknown>;
    resolve: (v: unknown) => void;
    reject: (e: unknown) => void;
  } | null>(null);

  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (e) {
      const c = totpChallenge(e);
      if (!c) throw e;
      return new Promise<T>((resolve, reject) => {
        pending.current = {
          retry: fn,
          resolve: (v) => resolve(v as T),
          reject,
        };
        setChallenge(c);
      });
    }
  }, []);

  const onCleared = useCallback(async () => {
    const p = pending.current;
    pending.current = null;
    setChallenge(null);
    if (!p) return;
    try {
      p.resolve(await p.retry());
    } catch (e) {
      p.reject(e);
    }
  }, []);

  const onClose = useCallback(() => {
    const p = pending.current;
    pending.current = null;
    setChallenge(null);
    p?.reject(new Error(STEP_UP_CANCELLED));
  }, []);

  const modal = challenge ? (
    <StepUpModal kind={challenge} onCleared={onCleared} onClose={onClose} />
  ) : null;

  return { guard, modal };
}
