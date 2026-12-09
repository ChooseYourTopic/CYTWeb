import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CommunityCoverArt } from "./CommunityCover";

const PERKS = [
  { title: "Discussions", body: "Posts, comments and wins in one feed" },
  { title: "Classroom", body: "Turn your topic's research into lessons" },
  { title: "Live calendar", body: "Calls and events your members join" },
  { title: "Leaderboard", body: "Points that keep members engaged" },
] as const;

const PREVIEW_TABS = ["Community", "Classroom", "Calendar", "Members", "Leaderboard"] as const;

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

/**
 * Homepage "Start a community" band (sits above the existing hero). "Start a
 * community" goes to the plan picker (/communities/start, which asks the visitor to
 * sign in first); "Browse communities" goes to /communities. The preview card is an
 * illustration only: it carries no real member counts.
 */
export function StartCommunitySection() {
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
          <Link
            href="/communities/start"
            className="cyt-gradient-bg inline-flex min-h-[46px] items-center gap-2 rounded-xl px-[22px] py-3.5 text-[15px] font-bold text-bg"
          >
            Start a community
            <ArrowRight aria-hidden size={16} strokeWidth={2.5} />
          </Link>
          <Link
            href="/communities"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-line bg-panel2 px-[22px] py-3.5 text-[15px] font-bold text-ink hover:border-[#31384c]"
          >
            Browse communities
          </Link>
        </div>
      </div>

      <figure className="m-0">
        <div className="overflow-hidden rounded-[18px] border border-line bg-panel shadow-[0_30px_80px_-40px_#000]">
          <div className="relative h-[190px]">
            <CommunityCoverArt idSuffix="home" />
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
            <Link
              href="/communities/start"
              className="cyt-gradient-bg inline-flex min-h-[46px] w-full items-center justify-center rounded-xl px-[22px] py-3.5 text-[15px] font-bold text-bg"
            >
              Start yours
            </Link>
          </div>
        </div>
        <figcaption className="mt-2 text-center text-[12px] text-dim">
          Example community, for illustration only. See live samples:{" "}
          <Link href="/c/clipping" className="text-mut underline-offset-2 hover:text-ink hover:underline">
            Clipping Lab
          </Link>{" "}
          ·{" "}
          <Link href="/c/fantasy-sports" className="text-mut underline-offset-2 hover:text-ink hover:underline">
            Fantasy Sports Tracker
          </Link>
        </figcaption>
      </figure>

    </section>
  );
}
