"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { LuArrowLeft, LuArrowRight, LuCheck, LuChevronDown, LuFileText, LuMic } from "react-icons/lu";
import { LevelBadge } from "@/components/level-badge";
import { ScoreRing } from "@/components/score-bar";
import { ButtonLink, Chip } from "@/components/ui/primitives";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { courseApi } from "@/lib/courses-api";
import { skipToNextLesson } from "../_components/lesson-nav";
import { LessonNotes } from "../_components/lesson-notes";
import { LessonGapExercise } from "../_components/lesson-gap-exercise";
import { LessonVideo } from "../_components/lesson-video";
import { LessonWords } from "../_components/lesson-words";

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const user = useCurrentUser();
  const { data, loading, error, reload } = useQuery(() => courseApi.detail(user.id, id), [user.id, id]);
  const [open, setOpen] = useState<Set<number>>(new Set([0]));

  if (loading)
    return (
      <div aria-busy>
        <Skeleton className="mb-6 h-40 rounded-2xl" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="mb-3 h-20 rounded-2xl" />
        ))}
      </div>
    );
  if (error || !data) return <ErrorState message={error ?? "Course not found."} onRetry={reload} />;

  const pct = data.total ? Math.round((data.done / data.total) * 100) : 0;
  const toggle = (i: number) => {
    const s = new Set(open);
    if (s.has(i)) s.delete(i);
    else s.add(i);
    setOpen(s);
  };
  // "Skip to next lesson": open the next lesson, close this one, and bring the next one into view
  const skipLesson = (li: number) => {
    setOpen(skipToNextLesson(open, li, data.lessons.length));
    requestAnimationFrame(() =>
      document.getElementById(`lesson-${li + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  return (
    <div>
      <Link
        href="/app/courses"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <LuArrowLeft className="size-4" /> My Courses
      </Link>

      <section className="card animate-rise relative mb-5 p-5">
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <div className="mb-1 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">
              Course · {data.lessons.length} lessons
            </div>
            <h1 className="text-xl leading-tight font-semibold tracking-tight">{data.name}</h1>
            <p className="mt-1 text-[13px] text-ink-soft">{data.description}</p>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-canvas px-4 py-3">
            <ScoreRing value={pct} max={100} size={52} stroke={5} label={<span className="text-xs">{pct}%</span>} />
            <div>
              <div className="text-base font-semibold">
                {data.done} / {data.total}
              </div>
              <div className="text-xs text-ink-faint">topics done</div>
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {data.lessons.map((lesson, li) => {
          const done = lesson.topics.filter((t) => data.topicStatus[t.id]).length;
          const isOpen = open.has(li);
          return (
            <div
              key={lesson.id}
              id={`lesson-${li}`}
              className="card animate-rise scroll-mt-4 overflow-hidden"
              style={{ animationDelay: `${li * 50}ms` }}
            >
              <button
                onClick={() => toggle(li)}
                className="flex w-full items-center gap-4 p-5 text-left"
                aria-expanded={isOpen}
              >
                <span
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-2xl font-display text-base font-semibold",
                    done === lesson.topics.length ? "bg-emerald-50 text-emerald-700" : "bg-ink/[0.05] text-ink-soft",
                  )}
                >
                  {done === lesson.topics.length ? <LuCheck className="size-5" /> : li + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold tracking-wide text-ink-faint uppercase">Lesson {li + 1}</div>
                  <div className="font-display text-base leading-tight font-semibold">{lesson.title}</div>
                </div>
                <span className="hidden text-sm font-semibold text-ink-soft sm:inline">
                  {done}/{lesson.topics.length} done
                </span>
                <LuChevronDown className={cn("size-5 text-ink-faint transition", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="border-t border-line bg-canvas/40 px-3 py-2 sm:px-5">
                  <LessonNotes notes={lesson.notes} />
                  {lesson.video && (
                    <LessonVideo
                      key={lesson.video.youtubeId}
                      userId={user.id}
                      lessonId={lesson.id}
                      video={lesson.video}
                      onSkipLesson={li < data.lessons.length - 1 ? () => skipLesson(li) : undefined}
                    />
                  )}
                  {lesson.gapExercise && <LessonGapExercise lessonId={lesson.id} text={lesson.gapExercise} />}
                  <LessonWords words={lesson.words} />
                  {lesson.topics.map((t) => {
                    const status = data.topicStatus[t.id];
                    return (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center gap-3 border-b border-line/70 px-2 py-3.5 last:border-0"
                      >
                        <span
                          className={cn(
                            "flex size-9 items-center justify-center rounded-xl",
                            status ? "bg-emerald-50 text-emerald-600" : "bg-white text-ink-faint ring-1 ring-ink/10",
                          )}
                        >
                          {status ? <LuCheck className="size-4" /> : <LuMic className="size-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold">{t.title}</div>
                          <div className="text-[13px] text-ink-faint">{t.questions.length} questions</div>
                        </div>
                        {status ? (
                          <>
                            <Chip tone="green">Done</Chip>
                            <LevelBadge level={status.level} size="sm" />
                            <ButtonLink href={`/app/report/${status.reportId}`} variant="secondary" size="sm">
                              <LuFileText className="size-3.5" /> View report
                            </ButtonLink>
                          </>
                        ) : (
                          <>
                            <Chip>Not started</Chip>
                            <ButtonLink href={`/app/speech?course=${data.id}&topic=${t.id}`} size="sm">
                              Start <LuArrowRight className="size-3.5" />
                            </ButtonLink>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
