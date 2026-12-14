"use client";

import { useEffect, useState } from "react";
import { cytapi } from "@/lib/api";

const KEY = "cyt_viewing_as";

/** Start looking at the app as this person. The API allows reading only, for 30 minutes. */
export async function startViewAs(userId: number, reason: string): Promise<void> {
  const { user } = await cytapi.admin.startViewAs(userId, reason);
  window.localStorage.setItem(KEY, user?.name ?? "");
  window.location.href = "/dashboard";
}

/**
 * On every page while an admin views as someone. The stored name is only a hint to ask the API,
 * so ordinary visitors never make that request; the API decides whether viewing is still on.
 */
export function ViewAsBanner() {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem(KEY) === null) return;
    let live = true;
    const check = () =>
      cytapi.admin
        .viewAs()
        .then(({ user }) => {
          if (!user) window.localStorage.removeItem(KEY);
          if (live) setName(user?.name ?? null);
        })
        // Can't tell: keep saying so rather than hide that this isn't their own account.
        .catch(() => live && setName((n) => n ?? window.localStorage.getItem(KEY)));
    check();
    const timer = setInterval(check, 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);

  if (name === null) return null;

  async function stop() {
    try {
      await cytapi.admin.stopViewAs();
      window.localStorage.removeItem(KEY);
      window.location.href = "/admin?tab=users";
    } catch {
      window.alert("Couldn't stop viewing. Please try again.");
    }
  }

  return (
    <div role="status" className="sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-warn px-4 py-2 text-[13.5px] font-semibold text-bg">
      You&apos;re viewing as {name}. You can look, but not change anything.
      <button type="button" onClick={stop} className="rounded-lg border border-bg px-2.5 py-0.5 text-[13px]">
        Stop viewing
      </button>
    </div>
  );
}
