"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError, cytapi } from "@/lib/api";

/** Where the "Confirm my email" link leads. It confirms the address; it never signs anyone in. */
export default function VerifyEmailPage() {
  const [result, setResult] = useState<"checking" | "ok" | "bad" | "error">("checking");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    cytapi.auth
      .verifyEmail(new URLSearchParams(window.location.search).get("token") ?? "")
      .then(() => setResult("ok"))
      .catch((e) => setResult(e instanceof ApiError && e.status === 422 ? "bad" : "error"));
  }, []);

  const text = {
    checking: ["Confirming your email…", ""],
    ok: ["Email confirmed", "Thanks. There's nothing else to do."],
    bad: ["That link didn't work", "It may have expired, or your email has changed since. Get a new link in Settings."],
    error: ["Something went wrong", "We couldn't check the link right now. Open it again in a minute."],
  }[result];

  return (
    <main className="mx-auto max-w-[1180px] px-6">
      <SiteHeader />
      <section className="mx-auto mt-16 max-w-md">
        <div role="status" className="rounded-2xl border border-line bg-panel p-8 shadow-[0_20px_60px_-30px_#000]">
          <h1 className="text-[26px] font-bold tracking-[-0.5px]">{text[0]}</h1>
          <p className="mt-2 text-[14px] text-mut">{text[1]}</p>
          {result !== "checking" && (
            <Link
              href={result === "ok" ? "/dashboard" : "/settings"}
              className="cyt-gradient-bg mt-6 block rounded-xl px-6 py-3.5 text-center text-[15px] font-bold text-bg"
            >
              {result === "ok" ? "Open your dashboard" : "Open Settings"}
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
