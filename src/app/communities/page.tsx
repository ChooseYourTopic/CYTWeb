"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Search, Users } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CommunityCover } from "@/components/community/CommunityCover";
import { cytapi, type CommunityCard } from "@/lib/api";
import { formatJoinPrice } from "@/lib/communityPrice";

function CommunityTile({ c }: { c: CommunityCard }) {
  const pending = c.status && c.status !== "active";
  return (
    <Link
      href={`/c/${c.slug}`}
      className="group flex flex-col overflow-hidden rounded-[18px] border border-line bg-panel transition-colors hover:border-[#31384c]"
    >
      <CommunityCover coverUrl={c.cover_url} name={c.name} slug={`tile-${c.slug}`} className="h-[120px]" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2">
          <b className="text-[16px] group-hover:text-ink">{c.name}</b>
          {c.visibility === "private" && <Lock aria-label="Private" size={13} className="text-dim" />}
        </div>
        {c.description && <p className="mt-1 line-clamp-2 text-[13.5px] text-mut">{c.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-[12px] text-dim">
          <span className="inline-flex items-center gap-1">
            <Users aria-hidden size={13} /> {c.members_count} {c.members_count === 1 ? "member" : "members"}
          </span>
          <span>· {formatJoinPrice(c.join_price_cents)} to join</span>
          {c.is_sample && <span className="rounded-full border border-line px-2 py-0.5">Sample</span>}
          {c.role && <span className="rounded-full border border-line px-2 py-0.5 capitalize">{c.role}</span>}
          {pending && <span className="rounded-full border border-warn px-2 py-0.5 text-warn">{c.status === "pending_payment" ? "Awaiting payment" : c.status}</span>}
        </div>
      </div>
    </Link>
  );
}

/** Browse public communities (+ "Your communities" when signed in). */
export default function CommunitiesPage() {
  const [list, setList] = useState<CommunityCard[] | null>(null);
  const [mine, setMine] = useState<CommunityCard[]>([]);
  const [q, setQ] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      cytapi
        .communities(q.trim() || undefined)
        .then((r) => {
          setList(r.communities);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    }, q ? 300 : 0);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    cytapi
      .myCommunities()
      .then((r) => setMine(r.communities))
      .catch(() => undefined);
  }, []);

  return (
    <main className="mx-auto max-w-[1180px] px-6 pb-16">
      <SiteHeader />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] font-bold leading-tight tracking-[-0.8px]">
            Browse <span className="cyt-gradient-text">communities</span>
          </h1>
          <p className="mt-1 text-mut">Join free. Learn, discuss and build alongside people on the same topic.</p>
        </div>
        <Link
          href="/communities/start"
          className="cyt-gradient-bg inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-3 text-[15px] font-bold text-bg"
        >
          Start a community <ArrowRight aria-hidden size={16} />
        </Link>
      </div>

      {mine.length > 0 && (
        <section className="mt-8" aria-labelledby="mine-h">
          <h2 id="mine-h" className="mb-3 text-[13px] font-bold uppercase tracking-[2px] text-mut">Your communities</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((c) => (
              <CommunityTile key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8" aria-labelledby="all-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="all-h" className="text-[13px] font-bold uppercase tracking-[2px] text-mut">Public communities</h2>
          <label className="flex w-full max-w-xs items-center gap-2 rounded-xl border border-line bg-panel2 px-3 sm:w-auto">
            <Search aria-hidden size={15} className="text-dim" />
            <span className="sr-only">Search communities</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or topic"
              className="w-full bg-transparent py-2 text-[14px] text-ink outline-none placeholder:text-dim"
            />
          </label>
        </div>

        {failed ? (
          <p className="rounded-xl border border-line bg-panel p-6 text-center text-mut">
            Communities couldn&apos;t load right now. Please refresh in a moment.
          </p>
        ) : list === null ? (
          <p className="p-6 text-center text-dim">Loading…</p>
        ) : list.length === 0 ? (
          <p className="rounded-xl border border-line bg-panel p-6 text-center text-mut">
            {q ? "No communities match that search." : "No public communities yet. Be the first!"}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <CommunityTile key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
