"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, Video } from "lucide-react";
import { cytapi, type CommunityDetail, type CommunityEventItem } from "@/lib/api";
import { formatWhen } from "./shared";

/** Calendar: upcoming events (then recent past ones). Admins add events. */
export function CalendarTab({ detail }: { detail: CommunityDetail }) {
  const slug = detail.community.slug;
  const isAdmin = detail.viewer.role === "owner" || detail.viewer.role === "admin";
  const [events, setEvents] = useState<CommunityEventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    cytapi
      .communityEvents(slug)
      .then((r) => setEvents(r.events))
      .catch(() => setError("The calendar couldn't load. Please refresh."));
  }, [slug]);
  useEffect(load, [load]);

  if (error) return <p role="alert" className="text-warn">{error}</p>;
  if (!events) return <p className="p-6 text-center text-dim">Loading calendar…</p>;

  const upcoming = events.filter((e) => !e.past);
  const past = events.filter((e) => e.past).reverse();

  return (
    <div>
      <EventList title="Upcoming" items={upcoming} empty="No upcoming events." />
      {past.length > 0 && <EventList title="Recent" items={past} empty="" muted />}
      {isAdmin && <AddEvent slug={slug} onAdded={load} />}
    </div>
  );
}

function EventList({ title, items, empty, muted }: { title: string; items: CommunityEventItem[]; empty: string; muted?: boolean }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-[13px] font-bold uppercase tracking-[2px] text-mut">{title}</h3>
      {items.length === 0 ? (
        <p className="rounded-[14px] border border-line bg-panel p-5 text-center text-mut">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((e) => (
            <li key={e.id} className={`flex gap-3 rounded-[14px] border border-line bg-panel p-4 ${muted ? "opacity-70" : ""}`}>
              <CalendarDays aria-hidden size={20} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <b className="block text-[15px]">{e.title}</b>
                <p className="text-[13px] text-mut">
                  {formatWhen(e.starts_at)} · {e.duration_minutes} min
                </p>
                {e.description && <p className="mt-1 text-[13.5px] text-mut">{e.description}</p>}
              </div>
              {e.location_url && !e.past && (
                <a href={e.location_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-fit items-center gap-1 rounded-lg border border-line bg-panel2 px-3 py-1.5 text-[13px] hover:border-[#31384c]">
                  <Video aria-hidden size={14} /> Join
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AddEvent({ slug, onAdded }: { slug: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [duration, setDuration] = useState(60);
  const [link, setLink] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await cytapi.createCommunityEvent(slug, {
        title: title.trim(),
        starts_at: new Date(when).toISOString(),
        duration_minutes: duration,
        location_url: link.trim() || undefined,
        description: description.trim() || undefined,
      });
      setOpen(false);
      setTitle("");
      setWhen("");
      setLink("");
      setDescription("");
      onAdded();
    } catch {
      setError("Couldn't add the event. Use a future time and an https:// link.");
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-xl border border-line bg-panel2 px-4 py-2 text-[13.5px] hover:border-[#31384c]">
        <Plus aria-hidden size={15} /> Add an event
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="max-w-lg space-y-2 rounded-[14px] border border-line bg-panel p-4">
      <input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" aria-label="Event title" className="cyt-input" />
      <div className="flex gap-2">
        <input required type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Starts at" className="cyt-input" />
        <input type="number" min={5} max={1440} value={duration} onChange={(e) => setDuration(Number(e.target.value))} aria-label="Duration in minutes" className="cyt-input w-28" />
      </div>
      <input type="url" maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder="Call link (optional)" aria-label="Call link" className="cyt-input" />
      <textarea rows={2} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details (optional)" aria-label="Details" className="cyt-input resize-none" />
      {error && <p role="alert" className="text-[13px] text-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="cyt-gradient-bg rounded-lg px-4 py-2 text-[13px] font-bold text-bg">Add event</button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 text-[13px] text-mut">Cancel</button>
      </div>
    </form>
  );
}
