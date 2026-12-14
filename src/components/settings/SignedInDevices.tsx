"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { cytapi, type SignedInDevice } from "@/lib/api";

/** "Chrome on Windows" from a user agent; good enough to recognise your own devices. */
export function deviceName(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const find = (pairs: [RegExp, string][]) => pairs.find(([re]) => re.test(ua))?.[1];
  // Order matters: Edge and Opera also say Chrome, and Chrome also says Safari.
  const browser = find([[/Edg/, "Edge"], [/OPR|Opera/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = find([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X|Macintosh/, "Mac"], [/CrOS/, "Chromebook"], [/Linux/, "Linux"]]);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? "Unknown device";
}

/** Settings → where you are signed in: sign out one device, or every other one. */
export function SignedInDevices() {
  const [devices, setDevices] = useState<SignedInDevice[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setDevices((await cytapi.devices.list()).data);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await action();
      setMsg({ ok: true, text: done });
      await load();
    } catch {
      setMsg({ ok: false, text: "Couldn't do that. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {loadFailed && <p className="mb-3 text-[13px] text-bad">Couldn&apos;t load your devices.</p>}
      {devices && devices.length > 0 && (
        <ul className="mb-4 grid gap-2">
          {devices.map((d) => {
            const name = deviceName(d.user_agent);
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel2 px-3.5 py-2.5">
                <div className="min-w-0 flex-1 text-[12.5px] text-mut">
                  <div className="text-[13.5px] font-semibold text-ink">{name}</div>
                  {d.current ? "This device" : `Last active ${d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : "unknown"}`}
                  {d.ip && ` · ${d.ip}`}
                </div>
                {!d.current && (
                  <button
                    type="button"
                    aria-label={`Sign out ${name}`}
                    disabled={busy}
                    onClick={() => run(() => cytapi.devices.signOut(d.id), `${name} was signed out.`)}
                    className="text-[13px] font-semibold text-bad hover:underline disabled:opacity-60"
                  >
                    Sign out
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => run(() => cytapi.endOtherSessions(), "Done. Only this device is signed in.")}
          disabled={busy}
          className="rounded-xl border border-line px-4 py-2 text-[13.5px] font-semibold text-ink disabled:opacity-60"
        >
          Sign out other devices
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
