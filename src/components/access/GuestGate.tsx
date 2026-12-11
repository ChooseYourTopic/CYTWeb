"use client";

import { useEffect, useState } from "react";
import { cytapi } from "@/lib/api";
import { can, isGuestMode, tierOf, type Feature } from "@/lib/access";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LockedNotice } from "./LockedNotice";

/**
 * Page-level licensing gate. In guest mode a page whose feature the visitor's tier
 * doesn't include shows a lock prompt instead of bouncing to /signin. Outside guest
 * mode it renders the page as before (pages keep their own sign-in redirects).
 */
export function GuestGate({ feature, children }: { feature: Feature; children: React.ReactNode }) {
  // Starts "checking" on server and client alike (guest mode lives in localStorage,
  // which the server can't see), then opens at once for non-guests.
  const [state, setState] = useState<"checking" | "open" | "locked">("checking");

  useEffect(() => {
    if (!isGuestMode()) {
      setState("open");
      return;
    }
    let cancelled = false;
    cytapi
      .me()
      .then((me) => !cancelled && setState(can(tierOf(me), feature) ? "open" : "locked"))
      .catch(() => !cancelled && setState(can("guest", feature) ? "open" : "locked"));
    return () => {
      cancelled = true;
    };
  }, [feature]);

  if (state === "open") return <>{children}</>;
  return (
    <main className="mx-auto max-w-[1180px] px-6 pb-16">
      <SiteHeader />
      {state === "checking" ? (
        <p className="mt-16 text-center text-dim">Loading…</p>
      ) : (
        <LockedNotice feature={feature} />
      )}
    </main>
  );
}
