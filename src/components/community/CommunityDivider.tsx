"use client";

import { useState } from "react";
import { FastTrackModal } from "./FastTrackModal";

/**
 * Decorative divider between the community section and the hero: a gradient wavy
 * line (brand → brand2, fading at both ends) with a small rounded badge centered on it.
 * The "+" badge is clickable and opens the fast track modal.
 */
export function CommunityDivider() {
  const [open, setOpen] = useState(false);

  return (
    <div role="separator" className="mt-4">
      <svg
        viewBox="0 0 1180 70"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block h-[70px] w-full"
      >
        <defs>
          <linearGradient id="cyt-divider-line" x1="0" x2="1">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0" />
            <stop offset="0.3" stopColor="var(--brand)" />
            <stop offset="0.7" stopColor="var(--brand2)" />
            <stop offset="1" stopColor="var(--brand2)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 35 C 200 35, 300 18, 420 35 S 560 52, 590 35 S 760 18, 880 35 S 1080 35, 1180 35"
          fill="none"
          stroke="url(#cyt-divider-line)"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Badge sits in HTML (not the stretched SVG) so it stays a true rounded square. */}
      <div className="relative -mt-[59px] mb-[11px] flex justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="More"
          aria-haspopup="dialog"
          className="grid h-12 w-12 cursor-pointer place-items-center rounded-[14px] border-2 border-brand2 bg-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
            <path d="M10 0 v20 M0 10 h20" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {open && <FastTrackModal onClose={() => setOpen(false)} />}
    </div>
  );
}
