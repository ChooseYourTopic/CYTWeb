"use client";

import { useCallback, useEffect, useState } from "react";
import { Heart, MessageCircle, Pin, Trash2 } from "lucide-react";
import {
  cytapi,
  type CommunityCommentItem,
  type CommunityDetail,
  type CommunityPostItem,
} from "@/lib/api";
import { timeAgo } from "./shared";

type Props = { detail: CommunityDetail; onNeedJoin: () => void };

/** Community tab: category filter, composer, posts with likes, comments and pinning. */
export function FeedTab({ detail, onNeedJoin }: Props) {
  const { community, viewer } = detail;
  const slug = community.slug;
  const canModerate = viewer.role === "owner" || viewer.role === "admin" || viewer.role === "moderator";
  const [category, setCategory] = useState("");
  const [posts, setPosts] = useState<CommunityPostItem[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (p: number) => {
      cytapi
        .communityPosts(slug, category || undefined, p)
        .then((r) => {
          setPosts((prev) => (p === 1 || !prev ? r.posts : [...prev, ...r.posts]));
          setHasMore(r.has_more);
          setPage(p);
        })
        .catch(() => setError("Posts couldn't load. Please refresh."));
    },
    [slug, category],
  );

  useEffect(() => {
    setPosts(null);
    load(1);
  }, [load]);

  function patch(id: number, changes: Partial<CommunityPostItem>) {
    setPosts((prev) => prev?.map((p) => (p.id === id ? { ...p, ...changes } : p)) ?? prev);
  }

  async function like(post: CommunityPostItem) {
    if (!viewer.is_member) return onNeedJoin();
    try {
      const r = await cytapi.likeCommunityPost(slug, post.id);
      patch(post.id, { liked: r.liked, likes_count: r.likes_count });
    } catch {
      setError("That like didn't save. Try again.");
    }
  }

  async function togglePin(post: CommunityPostItem) {
    try {
      await cytapi.updateCommunityPost(slug, post.id, { pinned: !post.pinned });
      load(1);
    } catch {
      setError("Couldn't change the pin.");
    }
  }

  async function remove(post: CommunityPostItem) {
    if (!window.confirm("Delete this post? This can't be undone.")) return;
    try {
      await cytapi.deleteCommunityPost(slug, post.id);
      setPosts((prev) => prev?.filter((p) => p.id !== post.id) ?? prev);
    } catch {
      setError("Couldn't delete that post.");
    }
  }

  return (
    <div>
      {viewer.is_member ? (
        <Composer detail={detail} onPosted={() => load(1)} />
      ) : (
        <button
          type="button"
          onClick={onNeedJoin}
          className="mb-4 w-full rounded-[14px] border border-line bg-panel px-4 py-3 text-left text-[14px] text-dim hover:border-[#31384c]"
        >
          Join to write something…
        </button>
      )}

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {["", ...community.categories].map((c) => (
          <button
            key={c || "all"}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`rounded-full border px-3 py-1.5 text-[12.5px] ${
              category === c ? "border-brand bg-brand/15 text-ink" : "border-line bg-panel2 text-mut hover:text-ink"
            }`}
          >
            {c || "All"}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-3 text-[13px] text-warn">{error}</p>}

      {posts === null ? (
        <p className="p-6 text-center text-dim">Loading posts…</p>
      ) : posts.length === 0 ? (
        <p className="rounded-[14px] border border-line bg-panel p-6 text-center text-mut">
          No posts here yet{viewer.is_member ? ". Start the conversation!" : "."}
        </p>
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => {
            const mine = viewer.user_id !== null && post.author.id === viewer.user_id;
            return (
              <li key={post.id} className="rounded-[14px] border border-line bg-panel p-4">
                <div className="flex items-center gap-2 text-[12.5px] text-dim">
                  <Avatar name={post.author.name} />
                  <span className="font-semibold text-mut">{post.author.name}</span>
                  <span>· {timeAgo(post.created_at)}</span>
                  {post.category && <span className="rounded-full border border-line px-2 py-0.5">{post.category}</span>}
                  {post.pinned && (
                    <span className="inline-flex items-center gap-1 text-warn">
                      <Pin aria-hidden size={12} /> Pinned
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => setOpen(open === post.id ? null : post.id)} className="mt-2 block w-full text-left">
                  <h3 className="text-[16px] font-bold">{post.title}</h3>
                  <p className={`mt-1 whitespace-pre-line text-[14px] text-mut ${open === post.id ? "" : "line-clamp-3"}`}>{post.body}</p>
                </button>
                <div className="mt-3 flex items-center gap-4 text-[13px] text-mut">
                  <button
                    type="button"
                    onClick={() => like(post)}
                    aria-pressed={post.liked}
                    aria-label={post.liked ? "Unlike" : "Like"}
                    className={`inline-flex items-center gap-1 hover:text-ink ${post.liked ? "text-bad" : ""}`}
                  >
                    <Heart aria-hidden size={15} fill={post.liked ? "currentColor" : "none"} /> {post.likes_count}
                  </button>
                  <button type="button" onClick={() => setOpen(open === post.id ? null : post.id)} className="inline-flex items-center gap-1 hover:text-ink">
                    <MessageCircle aria-hidden size={15} /> {post.comments_count}
                  </button>
                  {canModerate && (
                    <button type="button" onClick={() => togglePin(post)} className="inline-flex items-center gap-1 hover:text-ink">
                      <Pin aria-hidden size={14} /> {post.pinned ? "Unpin" : "Pin"}
                    </button>
                  )}
                  {(canModerate || mine) && (
                    <button type="button" onClick={() => remove(post)} className="ml-auto inline-flex items-center gap-1 hover:text-bad" aria-label="Delete post">
                      <Trash2 aria-hidden size={14} />
                    </button>
                  )}
                </div>
                {open === post.id && (
                  <Comments
                    detail={detail}
                    postId={post.id}
                    onNeedJoin={onNeedJoin}
                    onCommented={() => patch(post.id, { comments_count: post.comments_count + 1 })}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <button type="button" onClick={() => load(page + 1)} className="mt-4 w-full rounded-xl border border-line bg-panel2 py-2.5 text-[14px] text-mut hover:text-ink">
          Load more
        </button>
      )}
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="cyt-gradient-bg grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-bg">
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function Composer({ detail, onPosted }: { detail: CommunityDetail; onPosted: () => void }) {
  const { community, viewer } = detail;
  const canPin = viewer.role === "owner" || viewer.role === "admin" || viewer.role === "moderator";
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState(community.categories[0] ?? "");
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await cytapi.createCommunityPost(community.slug, { title: title.trim(), body, category: category || null, pinned });
      setTitle("");
      setBody("");
      setPinned(false);
      setOpen(false);
      onPosted();
    } catch {
      setError("Your post didn't go through. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 w-full rounded-[14px] border border-line bg-panel px-4 py-3 text-left text-[14px] text-dim hover:border-[#31384c]"
      >
        Write something…
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mb-4 rounded-[14px] border border-line bg-panel p-4">
      <label htmlFor="post-title" className="sr-only">Title</label>
      <input id="post-title" autoFocus required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="cyt-input mb-2" />
      <label htmlFor="post-body" className="sr-only">Post</label>
      <textarea id="post-body" required rows={4} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write something…" className="cyt-input mb-2 resize-y" />
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-[13px] text-mut">
          <span className="sr-only">Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-line bg-panel2 px-2 py-1.5 text-[13px] text-ink">
            {community.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        {canPin && (
          <label className="flex items-center gap-1.5 text-[13px] text-mut">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Pin to top
          </label>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-[13px] text-mut hover:text-ink">Cancel</button>
          <button type="submit" disabled={busy} className="cyt-gradient-bg rounded-lg px-4 py-2 text-[13px] font-bold text-bg disabled:opacity-60">
            {busy ? "Posting…" : "Post"}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] text-warn">{error}</p>}
    </form>
  );
}

function Comments({
  detail,
  postId,
  onNeedJoin,
  onCommented,
}: {
  detail: CommunityDetail;
  postId: number;
  onNeedJoin: () => void;
  onCommented: () => void;
}) {
  const slug = detail.community.slug;
  const [comments, setComments] = useState<CommunityCommentItem[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    cytapi
      .communityPost(slug, postId)
      .then((r) => setComments(r.post.comments))
      .catch(() => setComments([]));
  }, [slug, postId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const r = await cytapi.commentOnCommunityPost(slug, postId, text.trim());
      setComments((prev) => [...(prev ?? []), r.comment]);
      setText("");
      onCommented();
    } finally {
      setBusy(false);
    }
  }

  async function like(c: CommunityCommentItem) {
    if (!detail.viewer.is_member) return onNeedJoin();
    const r = await cytapi.likeCommunityComment(slug, c.id).catch(() => null);
    if (r) setComments((prev) => prev?.map((x) => (x.id === c.id ? { ...x, liked: r.liked, likes_count: r.likes_count } : x)) ?? prev);
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      {comments === null ? (
        <p className="text-[13px] text-dim">Loading comments…</p>
      ) : (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2 text-[13.5px]">
              <Avatar name={c.author.name} />
              <div className="flex-1 rounded-xl bg-panel2 px-3 py-2">
                <span className="font-semibold text-mut">{c.author.name}</span>{" "}
                <span className="text-dim">· {timeAgo(c.created_at)}</span>
                <p className="whitespace-pre-line text-ink">{c.body}</p>
                <button type="button" onClick={() => like(c)} aria-pressed={c.liked} className={`mt-1 inline-flex items-center gap-1 text-[12px] ${c.liked ? "text-bad" : "text-dim hover:text-ink"}`}>
                  <Heart aria-hidden size={12} fill={c.liked ? "currentColor" : "none"} /> {c.likes_count}
                </button>
              </div>
            </li>
          ))}
          {comments.length === 0 && <li className="text-[13px] text-dim">No comments yet.</li>}
        </ul>
      )}
      {detail.viewer.is_member ? (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor={`c-${postId}`} className="sr-only">Comment</label>
          <input id={`c-${postId}`} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" className="cyt-input" />
          <button type="submit" disabled={busy || !text.trim()} className="rounded-xl border border-line bg-panel2 px-4 text-[13px] font-semibold disabled:opacity-60">
            Reply
          </button>
        </form>
      ) : (
        <button type="button" onClick={onNeedJoin} className="mt-3 text-[13px] text-brand hover:underline">
          Join to comment
        </button>
      )}
    </div>
  );
}
