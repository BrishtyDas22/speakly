"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LuArrowLeft, LuCheck, LuGripVertical, LuLayers, LuSave, LuSearch, LuX } from "react-icons/lu";
import { Button, inputClass } from "@/components/ui/primitives";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { courseAdminApi } from "@/lib/courses-api";
import { adminApi } from "@/lib/mock/api";
import type { Lesson } from "@/lib/types";

interface PickedLesson {
  key: string; // courseId:lessonId
  courseName: string;
  lesson: Lesson;
}

export default function ComposeCoursePage() {
  const router = useRouter();
  const toast = useToast();
  const all = useQuery(() => courseAdminApi.allLessons(), []);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<PickedLesson[]>([]);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map<string, { courseName: string; items: { key: string; lesson: Lesson }[] }>();
    for (const row of all.data ?? []) {
      if (term && !row.lesson.title.toLowerCase().includes(term) && !row.courseName.toLowerCase().includes(term))
        continue;
      if (!map.has(row.courseId)) map.set(row.courseId, { courseName: row.courseName, items: [] });
      map.get(row.courseId)!.items.push({ key: `${row.courseId}:${row.lesson.id}`, lesson: row.lesson });
    }
    return [...map.values()];
  }, [all.data, q]);

  const isPicked = (key: string) => picked.some((p) => p.key === key);
  const toggle = (key: string, courseName: string, lesson: Lesson) =>
    setPicked((p) =>
      p.some((x) => x.key === key) ? p.filter((x) => x.key !== key) : [...p, { key, courseName, lesson }],
    );

  const drop = (to: number) => {
    if (dragIdx === null || dragIdx === to) return;
    setPicked((p) => {
      const next = [...p];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await courseAdminApi.saveCourse({
        name: name.trim(),
        description: desc.trim(),
        builtWith: "composed",
        lessons: adminApi.composeLessons(picked.map((p) => p.lesson)),
      });
      toast("Course saved to the library");
      router.push("/admin/courses");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't save.", "error");
      setSaving(false);
    }
  };

  const valid = name.trim() !== "" && picked.length > 0;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/courses"
            className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
          >
            <LuArrowLeft className="size-4" /> Course Library
          </Link>
          <h1 className="font-display text-xl font-semibold tracking-tight">Compose from existing</h1>
        </div>
        <Button onClick={save} disabled={!valid} loading={saving}>
          <LuSave className="size-4" /> Save course
        </Button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* All lessons */}
        <section className="card flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden">
          <div className="border-b border-line p-4">
            <h2 className="mb-3 font-display text-base font-semibold">All lessons</h2>
            <div className="relative">
              <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
              <input
                className={cn(inputClass, "pl-10")}
                placeholder="Search lessons or courses…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {all.loading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="mb-2 h-14" />)}
            {all.error && <ErrorState message={all.error} onRetry={all.reload} />}
            {all.data && groups.length === 0 && (
              <p className="py-10 text-center text-sm text-ink-soft">No lessons match “{q}”.</p>
            )}
            {groups.map((g) => (
              <div key={g.courseName} className="mb-4">
                <div className="px-2 pb-1.5 text-xs font-semibold tracking-wide text-ink-faint uppercase">
                  {g.courseName}
                </div>
                {g.items.map(({ key, lesson }) => {
                  const on = isPicked(key);
                  return (
                    <button
                      key={key}
                      onClick={() => toggle(key, g.courseName, lesson)}
                      className={cn(
                        "mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                        on ? "bg-brand-50" : "hover:bg-ink/[0.03]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-md ring-1",
                          on ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-ink/20",
                        )}
                      >
                        {on && <LuCheck className="size-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{lesson.title}</span>
                        <span className="block text-xs text-ink-faint">
                          {lesson.topics.length} topics · {lesson.topics.reduce((s, t) => s + t.questions.length, 0)}{" "}
                          questions
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* New course */}
        <section className="card p-5">
          <h2 className="mb-4 font-display text-base font-semibold">New course</h2>
          <div className="space-y-3">
            <input
              className={inputClass}
              placeholder="Course name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <textarea
              className={cn(inputClass, "h-20 resize-none py-3")}
              placeholder="Short description"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>
          <div className="mt-5 mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Lessons ({picked.length})</span>
            {picked.length > 1 && <span className="text-xs text-ink-faint">Drag to reorder</span>}
          </div>
          {picked.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-ink/10">
              <EmptyState
                icon={LuLayers}
                title="No lessons selected"
                description="Pick lessons from the list on the left."
                className="py-10"
              />
            </div>
          ) : (
            <ol className="space-y-2">
              {picked.map((p, i) => (
                <li
                  key={p.key}
                  draggable
                  onDragStart={() => setDragIdx(i)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverIdx(i);
                  }}
                  onDragLeave={() => setOverIdx((o) => (o === i ? null : o))}
                  onDrop={() => {
                    drop(i);
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  className={cn(
                    "flex cursor-grab items-center gap-3 rounded-xl bg-canvas px-3 py-3 ring-1 ring-transparent transition active:cursor-grabbing",
                    dragIdx === i && "opacity-40",
                    overIdx === i && dragIdx !== i && "ring-brand-400",
                  )}
                >
                  <LuGripVertical className="size-4 text-ink-faint" />
                  <span className="flex size-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.lesson.title}</span>
                    <span className="block truncate text-xs text-ink-faint">from {p.courseName}</span>
                  </span>
                  <button
                    onClick={() => setPicked((x) => x.filter((y) => y.key !== p.key))}
                    className="rounded-full p-1.5 text-ink-faint hover:bg-ink/5 hover:text-ink"
                    aria-label="Remove"
                  >
                    <LuX className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
