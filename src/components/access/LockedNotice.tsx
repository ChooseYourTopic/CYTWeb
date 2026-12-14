"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { FEATURE_LABEL, minTier, signInHref, type Feature } from "@/lib/access";

/**
 * What a visitor sees instead of a feature their tier doesn't include: a lock, what
 * the feature is, and "Sign in / upgrade to unlock" (sign-in returns them here).
 */
export function LockedNotice({
  feature,
  message,
  compact = false,
}: {
  feature: Feature;
  message?: string;
  compact?: boolean;
}) {
  const needsAccount = minTier(feature) === "standard";
  const text =
    message ??
    (needsAccount
      ? `${FEATURE_LABEL[feature]} needs a free account. You're browsing as a guest.`
      : `${FEATURE_LABEL[feature]} is part of a higher license.`);

  return (
    <div
      role="region"
      aria-label={`${FEATURE_LABEL[feature]} is locked`}
      className={`rounded-[14px] border border-line bg-panel text-center ${compact ? "p-5" : "mx-auto mt-10 max-w-md p-8"}`}
    >
      <Lock aria-hidden size={22} className="mx-auto text-dim" />
      <p className="mt-2 text-mut">{text}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link
          href={signInHref()}
          className="cyt-gradient-bg inline-flex min-h-[40px] items-center rounded-lg px-4 py-2 text-[13.5px] font-bold text-bg"
        >
          Sign in / upgrade to unlock
        </Link>
        {!needsAccount && (
          <Link href="/pricing" className="inline-flex min-h-[40px] items-center rounded-lg border border-line bg-panel2 px-4 py-2 text-[13.5px] text-ink">
            See plans
          </Link>
        )}
      </div>
    </div>
  );
}
