"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Lock, Users } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CommunityCover } from "@/components/community/CommunityCover";
import { FeedTab } from "@/components/community/tabs/FeedTab";
import { ClassroomTab } from "@/components/community/tabs/ClassroomTab";
import { CalendarTab } from "@/components/community/tabs/CalendarTab";
import { LeaderboardTab, MembersTab } from "@/components/community/tabs/PeopleTabs";
import { AboutTab } from "@/components/community/tabs/AboutTab";
import { ApiError, cytapi, type CommunityDetail } from "@/lib/api";
import { formatJoinPrice } from "@/lib/communityPrice";

const TABS = ["Community", "Classroom", "Calendar", "Members", "Leaderboard", "About"] as const;
type Tab = (typeof TABS)[number];

/** A community: Skool-style tabs over one feed, classroom, calendar and people. */
export default function CommunityPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug ?? "");
  const [detail, setDetail] = useState<CommunityDetail | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [tab, setTab] = useState<Tab>("Community");
  const [welcome, setWelcome] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    cytapi
      .community(slug)
      .then((d) => {
        setDetail(d);
        if (!d.viewer.signed_in) setTab("About");
        setState("ready");
      })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? "missing" : "error"));
  }, [slug]);

  useEffect(() => {
    load();
    const p = new URLSearchParams(window.location.search);
    setWelcome(p.get("welcome") === "1");
    if (p.get("joined") === "1") setNotice("Payment received. Welcome to the community!");
    const t = p.get("tab");
    const match = TABS.find((x) => x.toLowerCase() === t);
    if (match) setTab(match);
  }, [load]);

  async function join() {
    if (!detail) return;
    if (!detail.viewer.signed_in) {
      window.location.href = `/signin?next=${encodeURIComponent(`/c/${slug}`)}`;
      return;
    }
    setJoinBusy(true);
    setNotice(null);
    try {
      const res = await cytapi.joinCommunity(slug);
      // Paid community: the member pays the owner's price at join time.
      if (res.checkout && !res.checkout.simulated) {
        window.location.href = res.checkout.url;
        return;
      }
      if (res.checkout?.simulated) {
        setNotice("Test mode: you've joined and no card was charged. Paid joins go live when billing opens.");
      }
      load();
    } catch (e) {
      setNotice(
        e instanceof ApiError && e.status === 502
          ? "Checkout is unavailable right now. Please try again in a few minutes."
          : "Couldn't join just now. Please try again.",
      );
    } finally {
      setJoinBusy(false);
    }
  }

  async function leave() {
    if (!window.confirm("Leave this community?")) return;
    try {
      await cytapi.leaveCommunity(slug);
      load();
    } catch {
      setNotice("Couldn't leave just now.");
    }
  }

  async function finishPayment() {
    try {
      const { checkout } = await cytapi.resumeCommunityCheckout(slug);
      window.location.href = checkout.url;
    } catch {
      setNotice("Checkout couldn't open. Please try again in a moment.");
    }
  }

  if (state === "loading") {
    return (
      <main className="mx-auto max-w-[1180px] px-6">
        <SiteHeader />
        <p className="mt-16 text-center text-dim">Loading community…</p>
      </main>
    );
  }
  if (state !== "ready" || !detail) {
    return (
      <main className="mx-auto max-w-[1180px] px-6">
        <SiteHeader />
        <div className="mx-auto mt-16 max-w-md text-center">
          <h1 className="text-[26px] font-bold">{state === "missing" ? "Community not found" : "Something went wrong"}</h1>
          <p className="mt-2 text-mut">
            {state === "missing" ? "It may be private, not launched yet, or the link is wrong." : "Please refresh in a moment."}
          </p>
          <Link href="/communities" className="mt-5 inline-block text-brand hover:underline">Browse communities</Link>
        </div>
      </main>
    );
  }

  const { community, viewer } = detail;
  const pending = community.status !== "active";
  const paid = (community.join_price_cents ?? 0) > 0;
  const joinPrice = formatJoinPrice(community.join_price_cents);

  return (
    <main className="mx-auto max-w-[1180px] px-6 pb-16">
      <SiteHeader />

      {welcome && !pending && (
        <p role="status" className="mt-4 rounded-xl border border-[rgba(63,208,138,0.4)] bg-[rgba(63,208,138,0.1)] px-4 py-3 text-[14px]">
          Your community is live. Pin a welcome post, add a first course, and share the link: chooseyourtopic.com/c/{community.slug}
        </p>
      )}
      {pending && viewer.role === "owner" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(246,196,83,0.4)] bg-[rgba(246,196,83,0.1)] px-4 py-3 text-[14px]">
          <span>
            {community.status === "pending_payment"
              ? "Your community isn't live yet: finish payment to open it."
              : `Billing status: ${community.status}. Update payment to keep the community open.`}
          </span>
          <button type="button" onClick={finishPayment} className="cyt-gradient-bg rounded-lg px-4 py-2 text-[13.5px] font-bold text-bg">
            Finish payment
          </button>
        </div>
      )}
      {notice && <p role="alert" className="mt-4 text-[13px] text-warn">{notice}</p>}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-4 flex items-center gap-3">
            <div className="cyt-gradient-bg grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[18px] font-extrabold text-bg" aria-hidden>
              {(community.name.trim()[0] ?? "C").toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[24px] font-bold leading-tight">{community.name}</h1>
              <p className="text-[13px] text-dim">chooseyourtopic.com/c/{community.slug}</p>
            </div>
          </div>

          <div role="tablist" aria-label="Community sections" className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
            {TABS.map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-[14px] font-semibold ${
                  tab === t ? "border-brand text-ink" : "border-transparent text-mut hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div role="tabpanel" aria-label={tab}>
            {tab === "About" ? (
              <AboutTab detail={detail} onSaved={setDetail} />
            ) : !viewer.signed_in ? (
              <div className="rounded-[14px] border border-line bg-panel p-8 text-center">
                <Lock aria-hidden size={22} className="mx-auto text-dim" />
                <p className="mt-2 text-mut">Sign in or create a free account to see this community&apos;s posts, courses, events and members.</p>
                <Link
                  href={`/signin?next=${encodeURIComponent(`/c/${community.slug}`)}`}
                  className="cyt-gradient-bg mt-4 inline-flex min-h-[40px] items-center rounded-lg px-4 py-2 text-[13.5px] font-bold text-bg"
                >
                  Sign in
                </Link>
              </div>
            ) : !viewer.can_view_content ? (
              <div className="rounded-[14px] border border-line bg-panel p-8 text-center">
                <Lock aria-hidden size={22} className="mx-auto text-dim" />
                <p className="mt-2 text-mut">This is a private community. Join to see posts, courses and events.</p>
              </div>
            ) : tab === "Community" ? (
              <FeedTab detail={detail} onNeedJoin={join} />
            ) : tab === "Classroom" ? (
              <ClassroomTab detail={detail} />
            ) : tab === "Calendar" ? (
              <CalendarTab detail={detail} />
            ) : tab === "Members" ? (
              <MembersTab detail={detail} />
            ) : (
              <LeaderboardTab detail={detail} />
            )}
          </div>
        </div>

        <aside className="h-fit overflow-hidden rounded-[18px] border border-line bg-panel lg:sticky lg:top-6">
          <CommunityCover coverUrl={community.cover_url} name={community.name} slug={`aside-${community.slug}`} className="h-[140px]" />
          <div className="p-5">
            <b className="block text-[17px]">{community.name}</b>
            <p className="text-[12.5px] text-dim">chooseyourtopic.com/c/{community.slug}</p>
            {community.description && <p className="mt-2 line-clamp-4 text-[13.5px] text-mut">{community.description}</p>}
            <div className="-mx-5 my-4 grid grid-cols-3 border-y border-line text-center">
              <div className="px-1 py-3">
                <b className="flex items-center justify-center gap-1 text-[16px]"><Users aria-hidden size={14} />{community.members_count}</b>
                <span className="text-[12px] text-mut">Members</span>
              </div>
              <div className="border-l border-line px-1 py-3">
                <b className="block text-[16px]">{community.visibility === "public" ? "Public" : "Private"}</b>
                <span className="text-[12px] text-mut">Access</span>
              </div>
              <div className="border-l border-line px-1 py-3">
                <b className="block text-[16px]">{joinPrice}</b>
                <span className="text-[12px] text-mut">To join</span>
              </div>
            </div>
            {viewer.is_member ? (
              <div className="text-center text-[13px] text-mut">
                You&apos;re {viewer.role === "member" ? "a member" : `the ${viewer.role}`}
                {viewer.level ? ` · Level ${viewer.level}` : ""}
                {viewer.role !== "owner" && (
                  <button type="button" onClick={leave} className="ml-2 text-dim underline-offset-2 hover:text-ink hover:underline">
                    Leave
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={join}
                disabled={joinBusy || pending}
                className="cyt-gradient-bg inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2.5 text-[15px] font-bold text-bg disabled:opacity-60"
              >
                {joinBusy
                  ? "Joining…"
                  : !viewer.signed_in
                    ? "Sign in to join"
                    : paid
                      ? `Join for ${joinPrice}`
                      : "Join community"}
              </button>
            )}
            {!viewer.is_member && paid && (
              <p className="mt-2 text-center text-[12px] text-dim">Billed monthly by the community owner. Cancel anytime by leaving.</p>
            )}
            {community.is_sample && <p className="mt-3 text-center text-[12px] text-dim">Sample community by the ChooseYourTopic team</p>}
            <p className="mt-4 text-center text-[12.5px]">
              <Link href="/communities/start" className="text-mut hover:text-ink">Start your own community</Link>
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
