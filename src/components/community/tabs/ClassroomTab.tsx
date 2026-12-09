"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronLeft, PlayCircle, Plus } from "lucide-react";
import { ApiError, cytapi, type CommunityCourseItem, type CommunityDetail } from "@/lib/api";

/** Classroom: courses → lessons (text + video link). Admins add courses/lessons. */
export function ClassroomTab({ detail }: { detail: CommunityDetail }) {
  const slug = detail.community.slug;
  const isAdmin = detail.viewer.role === "owner" || detail.viewer.role === "admin";
  const [data, setData] = useState<{ courses: CommunityCourseItem[]; max_courses: number | null; linked_topic: { id: number; name: string } | null } | null>(null);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [lessonId, setLessonId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    cytapi
      .communityCourses(slug)
      .then(setData)
      .catch(() => setError("The classroom couldn't load. Please refresh."));
  }, [slug]);

  useEffect(load, [load]);

  if (error) return <p role="alert" className="text-warn">{error}</p>;
  if (!data) return <p className="p-6 text-center text-dim">Loading classroom…</p>;

  const course = data.courses.find((c) => c.id === courseId) ?? null;
  const atLimit = data.max_courses !== null && data.courses.length >= data.max_courses;

  if (course) {
    const lesson = course.lessons.find((l) => l.id === lessonId) ?? course.lessons[0] ?? null;
    return (
      <div>
        <button type="button" onClick={() => { setCourseId(null); setLessonId(null); }} className="mb-3 inline-flex items-center gap-1 text-[13px] text-mut hover:text-ink">
          <ChevronLeft aria-hidden size={15} /> All courses
        </button>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
          <nav aria-label="Lessons" className="rounded-[14px] border border-line bg-panel p-3">
            <b className="mb-2 block px-2 text-[14px]">{course.title}</b>
            <ol className="space-y-1">
              {course.lessons.map((l, i) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setLessonId(l.id)}
                    aria-current={lesson?.id === l.id}
                    className={`w-full rounded-lg px-2 py-1.5 text-left text-[13.5px] ${lesson?.id === l.id ? "bg-panel2 text-ink" : "text-mut hover:text-ink"}`}
                  >
                    {i + 1}. {l.title}
                  </button>
                </li>
              ))}
              {course.lessons.length === 0 && <li className="px-2 text-[13px] text-dim">No lessons yet.</li>}
            </ol>
            {isAdmin && <AddLesson slug={slug} courseId={course.id} onAdded={load} />}
          </nav>
          <article className="rounded-[14px] border border-line bg-panel p-5">
            {lesson ? (
              <>
                <h3 className="text-[20px] font-bold">{lesson.title}</h3>
                {lesson.video_url && (
                  <a href={lesson.video_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line bg-panel2 px-3 py-2 text-[13.5px] text-ink hover:border-[#31384c]">
                    <PlayCircle aria-hidden size={16} className="text-brand" /> Watch the video
                  </a>
                )}
                {lesson.body && <p className="mt-4 whitespace-pre-line text-[14.5px] leading-relaxed text-mut">{lesson.body}</p>}
              </>
            ) : (
              <p className="text-mut">This course has no lessons yet.</p>
            )}
          </article>
        </div>
      </div>
    );
  }

  return (
    <div>
      {data.linked_topic && (
        <p className="mb-4 rounded-[14px] border border-line bg-panel2 px-4 py-3 text-[13.5px] text-mut">
          Research from the linked topic{" "}
          <Link href={`/topic/${data.linked_topic.id}`} className="text-brand hover:underline">{data.linked_topic.name}</Link>{" "}
          feeds this classroom.
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {data.courses.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCourseId(c.id)}
            className="rounded-[14px] border border-line bg-panel p-4 text-left hover:border-[#31384c]"
          >
            <BookOpen aria-hidden size={20} className="text-brand" />
            <b className="mt-2 block text-[16px]">{c.title}</b>
            {c.description && <p className="mt-1 text-[13.5px] text-mut">{c.description}</p>}
            <p className="mt-3 text-[12.5px] text-dim">{c.lessons.length} {c.lessons.length === 1 ? "lesson" : "lessons"}</p>
          </button>
        ))}
      </div>
      {data.courses.length === 0 && <p className="rounded-[14px] border border-line bg-panel p-6 text-center text-mut">No courses yet.</p>}
      {isAdmin &&
        (atLimit ? (
          <p className="mt-4 text-[13px] text-dim">
            Your plan includes {data.max_courses} courses. For Business has unlimited courses.
          </p>
        ) : (
          <AddCourse slug={slug} onAdded={load} />
        ))}
    </div>
  );
}

function AddCourse({ slug, onAdded }: { slug: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await cytapi.createCommunityCourse(slug, { title: title.trim(), description: description.trim() || undefined });
      setTitle("");
      setDescription("");
      setOpen(false);
      onAdded();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 403 ? "Your plan's course limit is reached." : "Couldn't add the course.");
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-4 inline-flex items-center gap-1 rounded-xl border border-line bg-panel2 px-4 py-2 text-[13.5px] hover:border-[#31384c]">
        <Plus aria-hidden size={15} /> Add a course
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="mt-4 max-w-lg rounded-[14px] border border-line bg-panel p-4">
      <input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Course title" aria-label="Course title" className="cyt-input mb-2" />
      <textarea rows={2} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What it covers (optional)" aria-label="Course description" className="cyt-input mb-2 resize-none" />
      {error && <p role="alert" className="mb-2 text-[13px] text-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="cyt-gradient-bg rounded-lg px-4 py-2 text-[13px] font-bold text-bg">Add course</button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 text-[13px] text-mut">Cancel</button>
      </div>
    </form>
  );
}

function AddLesson({ slug, courseId, onAdded }: { slug: string; courseId: number; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [video, setVideo] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await cytapi.createCommunityLesson(slug, courseId, { title: title.trim(), body: body || undefined, video_url: video.trim() || undefined });
      setTitle("");
      setBody("");
      setVideo("");
      setOpen(false);
      onAdded();
    } catch {
      setError("Couldn't add the lesson (video links must start with https://).");
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1 px-2 text-[13px] text-brand hover:underline">
        <Plus aria-hidden size={14} /> Add lesson
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="mt-2 space-y-2">
      <input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lesson title" aria-label="Lesson title" className="cyt-input" />
      <input type="url" maxLength={500} value={video} onChange={(e) => setVideo(e.target.value)} placeholder="Video link (optional)" aria-label="Video link" className="cyt-input" />
      <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Lesson text" aria-label="Lesson text" className="cyt-input resize-y" />
      {error && <p role="alert" className="text-[12.5px] text-warn">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="cyt-gradient-bg rounded-lg px-3 py-1.5 text-[12.5px] font-bold text-bg">Add</button>
        <button type="button" onClick={() => setOpen(false)} className="px-2 text-[12.5px] text-mut">Cancel</button>
      </div>
    </form>
  );
}
