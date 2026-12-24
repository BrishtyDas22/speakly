"use client";

import Link from "next/link";
import { LuArrowRight, LuBookOpen, LuLayers, LuMessagesSquare, LuMic, LuSparkles } from "react-icons/lu";
import { ButtonLink, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useCurrentUser } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { courseApi } from "@/lib/courses-api";

export default function MyCoursesPage() {
  const user = useCurrentUser();
  const { data, loading, error, reload } = useQuery(() => courseApi.mine(user.id), [user.id]);

  return (
    <div>
      <PageHeader
        eyebrow="Learning path"
        title="My Courses"
        subtitle="Courses assigned to you by your admin, and the ones you create."
        actions={
          <ButtonLink href="/app/courses/create">
            <LuSparkles className="size-4" /> Create my course
          </ButtonLink>
        }
      />
      {loading && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && data.length === 0 && (
        <div className="card">
          <EmptyState
            icon={LuBookOpen}
            title="No course has been assigned yet"
            description="Meanwhile, try the Speech Analyzer or Role Play."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/app/speech">
                  <LuMic className="size-4" /> Speech Analyzer
                </ButtonLink>
                <ButtonLink href="/app/roleplay" variant="secondary">
                  <LuMessagesSquare className="size-4" /> Role Play
                </ButtonLink>
              </div>
            }
          />
        </div>
      )}
      {data && data.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c, i) => {
            const pct = c.total ? (c.done / c.total) * 100 : 0;
            return (
              <Link
                key={c.id}
                href={`/app/courses/${c.id}`}
                className="card group animate-rise tilt flex flex-col overflow-hidden"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="relative flex h-20 items-end border-b border-line bg-canvas px-5 pb-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-white text-ink ring-1 ring-ink/10">
                    <LuBookOpen className="size-4" />
                  </span>
                  {pct === 100 && (
                    <span className="absolute top-3 right-3 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Completed
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-display text-lg leading-tight font-semibold">{c.name}</h2>
                  <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{c.description}</p>
                  <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-ink-faint">
                    <LuLayers className="size-3.5" /> {c.lessons.length} lessons
                  </div>
                  <div className="mt-auto pt-5">
                    <div className="mb-1.5 flex justify-between text-[13px]">
                      <span className="font-semibold">
                        {c.done} / {c.total} topics done
                      </span>
                      <span className="text-ink-faint">{Math.round(pct)}%</span>
                    </div>
                    <ProgressBar value={pct} barClassName={pct === 100 ? "from-brand-700 to-brand-700" : undefined} />
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                    {c.done ? "Continue" : "Start course"}{" "}
                    <LuArrowRight className="size-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
