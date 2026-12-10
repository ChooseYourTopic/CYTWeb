"use client";

import { useEffect, useState } from "react";
import { cytapi, type CommunityAnalytics, type CommunityDetail, type MyTopic } from "@/lib/api";
import { centsToInput, formatJoinPrice, parseJoinPrice } from "@/lib/communityPrice";

/** About: description + facts. Admins also get Settings; Business admins get analytics. */
export function AboutTab({ detail, onSaved }: { detail: CommunityDetail; onSaved: (d: CommunityDetail) => void }) {
  const { community, viewer } = detail;
  const isAdmin = viewer.role === "owner" || viewer.role === "admin";

  return (
    <div className="space-y-4">
      <section className="rounded-[14px] border border-line bg-panel p-5">
        <h3 className="text-[18px] font-bold">{community.name}</h3>
        {community.description && <p className="mt-2 whitespace-pre-line text-[14.5px] text-mut">{community.description}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-[13.5px] sm:grid-cols-4">
          <Fact label="Topic" value={community.topic || "—"} />
          <Fact label="Visibility" value={community.visibility === "public" ? "Public" : "Private"} />
          <Fact label="Owner" value={community.owner.name} />
          <Fact label="Members" value={String(community.members_count)} />
          <Fact label="Price to join" value={formatJoinPrice(community.join_price_cents)} />
        </dl>
        {community.is_sample && (
          <p className="mt-4 text-[12.5px] text-dim">This is a sample community run by the ChooseYourTopic team to show how communities work.</p>
        )}
      </section>
      {isAdmin && <Settings detail={detail} onSaved={onSaved} />}
      {isAdmin && community.features.analytics && <Analytics slug={community.slug} />}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] uppercase tracking-wider text-dim">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

function Settings({ detail, onSaved }: { detail: CommunityDetail; onSaved: (d: CommunityDetail) => void }) {
  const c = detail.community;
  const [name, setName] = useState(c.name);
  const [description, setDescription] = useState(c.description ?? "");
  const [topic, setTopic] = useState(c.topic ?? "");
  const [cover, setCover] = useState(c.cover_url ?? "");
  const [visibility, setVisibility] = useState(c.visibility);
  const [categories, setCategories] = useState(c.categories.join(", "));
  const [linked, setLinked] = useState<number | "">(c.linked_topic?.id ?? "");
  const [price, setPrice] = useState(centsToInput(c.join_price_cents));
  const isOwner = detail.viewer.role === "owner";
  const canPrice = isOwner && (c.features.paid_joins ?? c.plan === "business");
  const [topics, setTopics] = useState<MyTopic[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (c.features.link_topic && detail.viewer.role === "owner") {
      cytapi.myTopics().then((r) => setTopics(r.topics)).catch(() => undefined);
    }
  }, [c.features.link_topic, detail.viewer.role]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const cats = categories.split(",").map((s) => s.trim()).filter(Boolean);
    const priceCents = parseJoinPrice(price);
    if (canPrice && priceCents === null) {
      setBusy(false);
      setMsg("Price must be blank (free) or between $1 and $999.");
      return;
    }
    try {
      const updated = await cytapi.updateCommunity(c.slug, {
        name: name.trim(),
        description: description.trim() || undefined,
        topic: topic.trim() || undefined,
        cover_url: cover.trim() || undefined,
        visibility,
        categories: cats,
        ...(canPrice && priceCents !== null ? { join_price_cents: priceCents } : {}),
        ...(c.features.link_topic && detail.viewer.role === "owner" ? { linked_company_id: linked === "" ? null : linked } : {}),
      });
      onSaved(updated);
      setMsg("Saved.");
    } catch {
      setMsg("Couldn't save. Check the fields (2-8 categories, https:// cover link).");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="rounded-[14px] border border-line bg-panel p-5">
      <h3 className="mb-3 text-[16px] font-bold">Settings</h3>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="text-[13px] font-semibold">Name<input required minLength={3} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="cyt-input mt-1" /></label>
        <label className="text-[13px] font-semibold">Topic<input maxLength={240} value={topic} onChange={(e) => setTopic(e.target.value)} className="cyt-input mt-1" /></label>
        <label className="text-[13px] font-semibold md:col-span-2">Description<textarea rows={3} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} className="cyt-input mt-1 resize-none" /></label>
        <label className="text-[13px] font-semibold">Cover image link<input type="url" maxLength={500} value={cover} onChange={(e) => setCover(e.target.value)} className="cyt-input mt-1" placeholder="https://…" /></label>
        <label className="text-[13px] font-semibold">Visibility
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as "public" | "private")} className="cyt-input mt-1">
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </label>
        {canPrice && (
          <label className="text-[13px] font-semibold md:col-span-2">Price to join <span className="font-normal text-dim">(USD per month, blank = free)</span>
            <input inputMode="decimal" maxLength={7} value={price} onChange={(e) => setPrice(e.target.value)} className="cyt-input mt-1" placeholder="Free" />
            <span className="mt-1 block text-[12px] font-normal text-dim">New members pay this when they join. Current members keep what they joined at.</span>
          </label>
        )}
        <label className="text-[13px] font-semibold md:col-span-2">Post categories <span className="font-normal text-dim">(comma separated)</span>
          <input value={categories} onChange={(e) => setCategories(e.target.value)} className="cyt-input mt-1" />
        </label>
        {c.features.link_topic && detail.viewer.role === "owner" && (
          <label className="text-[13px] font-semibold md:col-span-2">Linked ChooseYourTopic topic
            <select value={linked} onChange={(e) => setLinked(e.target.value === "" ? "" : Number(e.target.value))} className="cyt-input mt-1">
              <option value="">None</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" disabled={busy} className="cyt-gradient-bg rounded-lg px-4 py-2 text-[13.5px] font-bold text-bg disabled:opacity-60">
          {busy ? "Saving…" : "Save settings"}
        </button>
        {msg && <span role="status" className="text-[13px] text-mut">{msg}</span>}
      </div>
    </form>
  );
}

function Analytics({ slug }: { slug: string }) {
  const [a, setA] = useState<CommunityAnalytics | null>(null);
  useEffect(() => {
    cytapi.communityAnalytics(slug).then(setA).catch(() => undefined);
  }, [slug]);
  if (!a) return null;
  const tiles: [string, number][] = [
    ["Members", a.members_total],
    ["New this week", a.members_new_7d],
    ["New in 30 days", a.members_new_30d],
    ["Active in 30 days", a.active_members_30d],
    ["Posts in 30 days", a.posts_30d],
    ["Comments in 30 days", a.comments_30d],
  ];
  return (
    <section className="rounded-[14px] border border-line bg-panel p-5">
      <h3 className="mb-3 text-[16px] font-bold">Member analytics</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-panel2 p-3">
            <dt className="text-[12px] text-mut">{label}</dt>
            <dd className="text-[22px] font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
