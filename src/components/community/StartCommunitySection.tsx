"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { CommunityWaitlistSource } from "@/lib/api";
import { CommunityWaitlistModal } from "./CommunityWaitlistModal";

const PERKS = [
  { title: "Discussions", body: "Posts, comments and wins in one feed" },
  { title: "Classroom", body: "Turn your topic's research into lessons" },
  { title: "Live calendar", body: "Calls and events your members join" },
  { title: "Leaderboard", body: "Points that keep members engaged" },
] as const;

const PREVIEW_TABS = ["Community", "Classroom", "Calendar", "Members", "Leaderboard"] as const;

// Member dots around the "C" mark on the preview cover (cx, cy, color token).
const MEMBER_DOTS = [
  [160, 50, "var(--brand)"],
  [150, 140, "var(--good)"],
  [440, 45, "var(--warn)"],
  [455, 140, "var(--brand2)"],
  [230, 170, "var(--bad)"],
  [380, 172, "var(--brand)"],
] as const;

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" className="mt-0.5 shrink-0">
      <circle cx="9" cy="9" r="9" fill="var(--good)" fillOpacity="0.18" />
      <path
        d="M5 9.3l2.6 2.5L13 6.5"
        stroke="var(--good)"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PreviewCover() {
  return (
    <svg
      viewBox="0 0 600 190"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="cyt-comm-cover" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2a4d" />
          <stop offset="1" stopColor="#2a1f55" />
        </linearGradient>
        <radialGradient id="cyt-comm-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--brand2)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--brand2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="190" fill="url(#cyt-comm-cover)" />
      <circle cx="300" cy="95" r="150" fill="url(#cyt-comm-glow)" />
      <g stroke="var(--brand)" strokeOpacity="0.45" strokeWidth="1.5">
        {MEMBER_DOTS.map(([x, y]) => (
          <line key={`l-${x}-${y}`} x1="300" y1="95" x2={x} y2={y} />
        ))}
        <line x1="160" y1="50" x2="150" y2="140" />
        <line x1="440" y1="45" x2="455" y2="140" />
      </g>
      {MEMBER_DOTS.map(([x, y, color]) => (
        <g key={`p-${x}-${y}`}>
          <circle cx={x} cy={y} r="15" fill={color} />
          <circle cx={x} cy={y - 4} r="5" fill="var(--bg)" fillOpacity="0.55" />
          <path d={`M${x - 8} ${y + 9} q8 -9 16 0`} fill="var(--bg)" fillOpacity="0.55" />
        </g>
      ))}
      <circle cx="300" cy="95" r="30" fill="var(--bg)" stroke="var(--brand2)" strokeWidth="3" />
      <text
        x="300"
        y="104"
        textAnchor="middle"
        fontSize="26"
        fontWeight="800"
        fill="var(--brand)"
        fontFamily="system-ui"
      >
        C
      </text>
    </svg>
  );
}

/**
 * Homepage "Start a community" band (sits above the existing hero). Communities are
 * not built yet, so both buttons open the early-access waitlist. The preview card is
 * an illustration only — it carries no real member counts.
 */
export function StartCommunitySection() {
  const [waitlist, setWaitlist] = useState<CommunityWaitlistSource | null>(null);

  return (
    <section
      aria-labelledby="start-community-heading"
      className="grid grid-cols-1 items-center gap-7 pb-7 pt-10 min-[860px]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] min-[860px]:gap-10"
    >
      <div>
        <h2
          id="start-community-heading"
          className="mb-3.5 text-[34px] font-bold leading-[1.05] tracking-[-1px] min-[860px]:text-[42px]"
          style={{ textWrap: "balance" } as React.CSSProperties}
        >
          Start a <span className="cyt-gradient-text">community</span> around your topic.
        </h2>
        <p className="mb-5 max-w-[52ch] text-[16.5px] text-mut">
          Bring people together around the idea you&apos;re building. Your AI agent team does
          the research, and your community learns, discusses and builds alongside it.
        </p>

        <ul className="mb-6 grid grid-cols-1 gap-x-[18px] gap-y-2.5 sm:grid-cols-2">
          {PERKS.map((perk) => (
            <li key={perk.title} className="flex items-start gap-2.5 text-[14.5px]">
              <CheckIcon />
              <div>
                {perk.title}
                <small className="block text-[13px] text-mut">{perk.body}</small>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setWaitlist("homepage_start")}
            className="cyt-gradient-bg inline-flex min-h-[46px] items-center gap-2 rounded-xl px-[22px] py-3.5 text-[15px] font-bold text-bg"
          >
            Start a community
            <ArrowRight aria-hidden size={16} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={() => setWaitlist("homepage_browse")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-line bg-panel2 px-[22px] py-3.5 text-[15px] font-bold text-ink hover:border-[#31384c]"
          >
            Browse communities
          </button>
        </div>
      </div>

      <figure className="m-0">
        <div className="overflow-hidden rounded-[18px] border border-line bg-panel shadow-[0_30px_80px_-40px_#000]">
          <div className="relative h-[190px]">
            <PreviewCover />
          </div>
          <div className="px-[22px] pb-[22px] pt-5">
            <div className="mb-2 flex items-center gap-3">
              <div
                aria-hidden="true"
                className="cyt-gradient-bg grid h-11 w-11 place-items-center rounded-xl text-[18px] font-extrabold text-bg"
              >
                A
              </div>
              <div>
                <b className="block text-[18px]">AI for Small Business</b>
                <span className="text-[13px] text-dim">Example community</span>
              </div>
            </div>
            <p className="mb-3.5 mt-1.5 text-[14px] text-mut">
              Owners learning to put AI to work in their business, one topic at a time.
            </p>
            <div className="mb-4 flex flex-wrap gap-2">
              {PREVIEW_TABS.map((tab) => (
                <span
                  key={tab}
                  className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-[12.5px] text-mut"
                >
                  {tab}
                </span>
              ))}
            </div>
            {/* Neutral stats: no member counts until communities are real. */}
            <div className="-mx-[22px] mb-4 grid grid-cols-3 border-y border-line text-center">
              <div className="px-1 py-3">
                <b className="block text-[17px]">5</b>
                <span className="text-[12.5px] text-mut">Spaces</span>
              </div>
              <div className="border-l border-line px-1 py-3">
                <b className="block text-[17px]">
                  <span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full bg-good" />
                  Live
                </b>
                <span className="text-[12.5px] text-mut">Calls</span>
              </div>
              <div className="border-l border-line px-1 py-3">
                <b className="block text-[17px]">Free</b>
                <span className="text-[12.5px] text-mut">To join</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWaitlist("homepage_start")}
              className="cyt-gradient-bg inline-flex min-h-[46px] w-full items-center justify-center rounded-xl px-[22px] py-3.5 text-[15px] font-bold text-bg"
            >
              Join community
            </button>
          </div>
        </div>
        <figcaption className="mt-2 text-center text-[12px] text-dim">
          Example community, for illustration only
        </figcaption>
      </figure>

      {waitlist && (
        <CommunityWaitlistModal source={waitlist} onClose={() => setWaitlist(null)} />
      )}
    </section>
  );
}
