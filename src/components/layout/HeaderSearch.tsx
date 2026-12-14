"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cytapi, type CommunityCard, type MyTopic } from "@/lib/api";
import { formatJoinPrice } from "@/lib/communityPrice";

/**
 * Quick topic search in the site header (Dec 9 2026). Signed in, it matches
 * your own topics (name or subject, loaded once on first focus); for everyone
 * it also matches public communities by topic. Arrow keys + Enter pick a
 * result, Escape closes.
 */

type Hit = { key: string; href: string; label: string; sub: string; group: "Your topics" | "Communities" };

export function HeaderSearch({ authed }: { authed: boolean | null }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [topics, setTopics] = useState<MyTopic[] | null>(null);
  const [communities, setCommunities] = useState<CommunityCard[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);

  // Load the signed-in user's topics once, the first time the box is used.
  function loadTopics() {
    if (authed && topics === null) {
      setTopics([]);
      cytapi
        .myTopics()
        .then((r) => setTopics(r.topics ?? []))
        .catch(() => setTopics([]));
    }
  }

  // Public communities matching the text (debounced).
  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setCommunities([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      cytapi
        .communities(term)
        .then((r) => !cancelled && setCommunities(r.communities ?? []))
        .catch(() => !cancelled && setCommunities([]));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  // Close when clicking anywhere else.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const term = q.trim().toLowerCase();
  const hits: Hit[] = term
    ? [
        ...(topics ?? [])
          .filter((t) => `${t.name} ${t.topic}`.toLowerCase().includes(term))
          .slice(0, 6)
          .map((t) => ({
            key: `t${t.id}`,
            href: `/topic/${t.id}`,
            label: t.name,
            sub: t.topic,
            group: "Your topics" as const,
          })),
        ...communities.slice(0, 5).map((c) => ({
          key: `c${c.id}`,
          href: `/c/${c.slug}`,
          label: c.name,
          sub: `${c.topic ?? "Community"} · ${formatJoinPrice(c.join_price_cents)} to join`,
          group: "Communities" as const,
        })),
      ]
    : [];

  useEffect(() => setActive(0), [q]);

  function go(h: Hit) {
    setOpen(false);
    setQ("");
    router.push(h.href);
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(hits.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (hits[active]) go(hits[active]);
      else if (term) {
        setOpen(false);
        router.push(authed ? "/dashboard" : "/communities");
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={boxRef} className="relative w-full max-w-[320px]">
      <label className="cyt-search flex h-9 items-center gap-2 rounded-lg border border-line bg-panel2 px-3 text-[13.5px]">
        <Search size={15} className="shrink-0 text-dim" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            loadTopics();
            setOpen(true);
          }}
          onKeyDown={onKey}
          placeholder={authed ? "Search your topics and communities" : "Search topics"}
          aria-label="Search topics"
          role="combobox"
          aria-expanded={open && term.length > 0}
          aria-controls="cyt-search-results"
          className="w-full min-w-0 bg-transparent text-ink outline-none placeholder:text-dim"
        />
      </label>

      {open && term && (
        <div
          id="cyt-search-results"
          role="listbox"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-full min-w-[280px] overflow-hidden rounded-xl border border-line bg-panel shadow-xl"
        >
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-mut">No topics match &ldquo;{q.trim()}&rdquo;.</p>
          ) : (
            hits.map((h, i) => (
              <div key={h.key}>
                {(i === 0 || hits[i - 1].group !== h.group) && (
                  <div className="px-4 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-dim">
                    {h.group}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(h)}
                  className={`block w-full px-4 py-2 text-left ${i === active ? "bg-panel2" : ""}`}
                >
                  <span className="block truncate text-[13.5px] font-semibold text-ink">{h.label}</span>
                  <span className="block truncate text-[12px] text-mut">{h.sub}</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
