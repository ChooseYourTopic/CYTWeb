"use client";

import { useCallback, useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import {
  cytapi,
  type CommunityDetail,
  type CommunityLeaderboard,
  type CommunityMemberItem,
  type CommunityRole,
} from "@/lib/api";
import { Avatar } from "./FeedTab";

const ROLE_LABEL: Record<CommunityRole, string> = {
  owner: "Owner",
  admin: "Admin",
  moderator: "Moderator",
  member: "Member",
};

/** Members list. On For Business the owner can make members admins/moderators. */
export function MembersTab({ detail }: { detail: CommunityDetail }) {
  const slug = detail.community.slug;
  const canAssign = detail.viewer.role === "owner" && detail.community.features.staff_roles;
  const [data, setData] = useState<{ total: number; members: CommunityMemberItem[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    cytapi.communityMembers(slug).then(setData).catch(() => setError("Members couldn't load. Please refresh."));
  }, [slug]);
  useEffect(load, [load]);

  async function setRole(userId: number, role: Exclude<CommunityRole, "owner">) {
    try {
      await cytapi.setCommunityRole(slug, userId, role);
      load();
    } catch {
      setError("Couldn't change that role.");
    }
  }

  if (!data) return error ? <p role="alert" className="text-warn">{error}</p> : <p className="p-6 text-center text-dim">Loading members…</p>;

  return (
    <div>
      <p className="mb-3 text-[13px] text-mut">{data.total} {data.total === 1 ? "member" : "members"}</p>
      {error && <p role="alert" className="mb-2 text-[13px] text-warn">{error}</p>}
      <ul className="divide-y divide-line rounded-[14px] border border-line bg-panel">
        {data.members.map((m) => (
          <li key={m.id ?? m.name} className="flex items-center gap-3 px-4 py-3">
            <Avatar name={m.name} />
            <div className="min-w-0 flex-1">
              <b className="block text-[14px]">{m.name}</b>
              <span className="text-[12.5px] text-dim">Level {m.level} · {m.points} points</span>
            </div>
            {canAssign && m.role !== "owner" && m.id !== null ? (
              <select
                aria-label={`Role for ${m.name}`}
                value={m.role}
                onChange={(e) => setRole(m.id as number, e.target.value as Exclude<CommunityRole, "owner">)}
                className="rounded-lg border border-line bg-panel2 px-2 py-1 text-[12.5px] text-ink"
              >
                <option value="member">Member</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
            ) : (
              m.role !== "member" && <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-mut">{ROLE_LABEL[m.role]}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Leaderboard: level ladder (share of members per level) + top members. */
export function LeaderboardTab({ detail }: { detail: CommunityDetail }) {
  const [data, setData] = useState<CommunityLeaderboard | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    cytapi.communityLeaderboard(detail.community.slug).then(setData).catch(() => setError(true));
  }, [detail.community.slug]);

  if (error) return <p role="alert" className="text-warn">The leaderboard couldn&apos;t load. Please refresh.</p>;
  if (!data) return <p className="p-6 text-center text-dim">Loading leaderboard…</p>;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="rounded-[14px] border border-line bg-panel p-4">
        <h3 className="mb-1 text-[15px] font-bold">Levels</h3>
        <p className="mb-3 text-[12.5px] text-mut">Earn points when other members like your posts and comments.</p>
        {data.me && (
          <p className="mb-3 rounded-xl bg-panel2 px-3 py-2 text-[13px]">
            You&apos;re <b>Level {data.me.level}</b> with {data.me.points} points
            {data.me.next_level_at !== null && <> · {data.me.next_level_at - data.me.points} to the next level</>}
          </p>
        )}
        <ol className="space-y-1.5">
          {data.levels.map((l) => (
            <li key={l.level} className="flex items-center gap-2 text-[13px]">
              <span className="w-16 shrink-0 font-semibold">Level {l.level}</span>
              <span className="w-20 shrink-0 text-dim">{l.min_points}+ pts</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-panel2" aria-hidden>
                <span className="cyt-gradient-bg block h-full" style={{ width: `${l.percent}%` }} />
              </span>
              <span className="w-10 shrink-0 text-right text-dim">{l.percent}%</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="rounded-[14px] border border-line bg-panel p-4">
        <h3 className="mb-3 flex items-center gap-2 text-[15px] font-bold">
          <Trophy aria-hidden size={16} className="text-warn" /> Top members
        </h3>
        <ol className="space-y-2">
          {data.leaders.map((m) => (
            <li key={`${m.rank}-${m.id}`} className="flex items-center gap-3 text-[14px]">
              <span className="w-6 text-right font-bold text-mut">{m.rank}</span>
              <Avatar name={m.name} />
              <span className="flex-1">{m.name}</span>
              <span className="text-[12.5px] text-dim">Lv {m.level}</span>
              <span className="w-14 text-right font-semibold">{m.points}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
