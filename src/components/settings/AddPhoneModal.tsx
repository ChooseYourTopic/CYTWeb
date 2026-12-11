"use client";

import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { cytapi, ApiError } from "@/lib/api";
import { COUNTRY_CODES, isValidPhone, toE164 } from "@/lib/phone";

/** Pull the API's `error` code out of an ApiError message ("API 409: {...}"). */
function apiErrorCode(e: unknown): string | null {
  if (!(e instanceof ApiError)) return null;
  const json = e.message.replace(/^API \d+:\s*/, "");
  try {
    return (JSON.parse(json) as { error?: string }).error ?? null;
  } catch {
    return null;
  }
}

function messageFor(e: unknown, fallback: string): string {
  switch (apiErrorCode(e)) {
    case "phone_taken":
      return "That number is already on another account.";
    case "phone_already_set":
      return "Your account already has a phone number.";
    case "invalid_code":
      return "That code didn't match. Check it and try again.";
    case "too_many_attempts":
      return "Too many wrong codes. Wait a few minutes, then send a new one.";
    case "sms_send_failed":
      return "We couldn't send the text right now. Check the number or try again shortly.";
    default:
      return e instanceof ApiError && e.status === 422
        ? "Enter a valid mobile number for the selected country."
        : fallback;
  }
}

/**
 * Settings → Profile: add a phone number to an account that has none. The
 * number is the SMS sign-in identity, so it is saved only after the user proves
 * they own it with the same texted 6-digit code the sign-in page uses.
 */
export function AddPhoneModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (phone: string) => void;
}) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [dialCode, setDialCode] = useState("+1");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const e164 = toE164(dialCode, phone);

  async function sendCode() {
    if (busy) return;
    if (!isValidPhone(e164)) {
      setError("Enter a valid mobile number for the selected country.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cytapi.phone.request(e164);
      setCode("");
      setStep("code");
    } catch (e) {
      setError(messageFor(e, "We couldn't send the text right now. Please try again shortly."));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (busy) return;
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await cytapi.phone.verify(e164, code);
      onSaved(res.phone);
    } catch (e) {
      setError(messageFor(e, "Couldn't save your number. Please try again."));
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-phone-title"
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl border border-line bg-panel p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div
            id="add-phone-title"
            className="flex items-center gap-2 text-[15px] font-semibold text-ink"
          >
            <Smartphone size={16} className="text-brand" /> Add phone number
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-mut transition-colors hover:text-ink"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {step === "phone" ? (
          <>
            <p className="mt-2 text-[13px] text-mut">
              We&apos;ll text a 6-digit code to confirm it&apos;s yours. You can then sign in
              with this number too.
            </p>
            <div className="mt-4 flex gap-2">
              <select
                aria-label="Country code"
                className="cyt-input w-auto"
                value={dialCode}
                onChange={(e) => setDialCode(e.target.value)}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                className="cyt-input"
                placeholder="(555) 123-4567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendCode();
                }}
              />
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-[13px] text-mut">
              Enter the code we texted to <span className="text-ink">{e164}</span>.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              className="cyt-input mt-4 text-center text-[20px] font-semibold tracking-[0.4em]"
              placeholder="••••••"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
            />
          </>
        )}

        {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}

        <div className="mt-4 flex items-center justify-between gap-3">
          {step === "code" ? (
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setError(null);
              }}
              className="text-[13px] text-mut transition-colors hover:text-ink"
            >
              ← Change number
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={step === "phone" ? sendCode : save}
            disabled={busy}
            className="cyt-gradient-bg rounded-xl px-4 py-2 text-[14px] font-bold text-bg disabled:opacity-60"
          >
            {step === "phone"
              ? busy
                ? "Sending…"
                : "Text me a code"
              : busy
                ? "Saving…"
                : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
