"use client";

import Link from "next/link";
import { useState } from "react";
import { LuBookOpen, LuEye, LuLayers, LuMic, LuPencil, LuSend, LuSparkles, LuTrash2 } from "react-icons/lu";
import { AssignModal } from "@/components/assign-modal";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Button, ButtonLink, Chip, PageHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useQuery } from "@/lib/hooks";
import { formatDate } from "@/lib/level";
import { courseAdminApi } from "@/lib/courses-api";
import type { Course } from "@/lib/types";
import { VoiceAssign } from "./_components/voice-assign";

export default function CourseLibraryPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useQuery(() => courseAdminApi.courses(), []);
  const [assign, setAssign] = useState<Course | null>(null);
  const [view, setView] = useState<Course | null>(null);
  const [del, setDel] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      await courseAdminApi.deleteCourse(del.id);
      toast(`Deleted “${del.name}”`);
      setDel(null);
      reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't delete the course.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Course Library"
        subtitle="Build courses with AI or compose them from existing lessons, then assign them."
        actions={
          <>
            <Button variant="secondary" onClick={() => setVoice(true)}>
              <LuMic className="size-4" /> Voice assign
            </Button>
            <ButtonLink href="/admin/courses/compose" variant="secondary">
              <LuLayers className="size-4" /> Compose from existing
            </ButtonLink>
            <ButtonLink href="/admin/courses/new">
              <LuSparkles className="size-4" /> Create with AI
            </ButtonLink>
          </>
        }
      />

      {loading && <TableSkeleton rows={4} />}
      {error && (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      )}
      {data && data.length === 0 && (
        <div className="card">
          <EmptyState
            icon={LuBookOpen}
            title="No courses yet"
            description="Create your first course with AI."
            action={
              <ButtonLink href="/admin/courses/new">
                <LuSparkles className="size-4" /> Create with AI
              </ButtonLink>
            }
          />
        </div>
      )}
      {data && data.length > 0 && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-left text-ink-soft">
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 text-right font-semibold">Lessons</th>
                  <th className="px-4 py-3 text-right font-semibold">Assignees</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold">Built with</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map(({ course, assignees }) => (
                  <tr key={course.id} className="border-b border-line/70 last:border-0 hover:bg-brand-50/30">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ink/[0.05] text-ink">
                          <LuBookOpen className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold">{course.name}</div>
                          <div className="max-w-xs truncate text-xs text-ink-faint">{course.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{course.lessons.length}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{assignees}</td>
                    <td className="px-4 py-3.5 text-ink-soft">{formatDate(course.createdAt)}</td>
                    <td className="px-4 py-3.5">
                      {course.builtWith === "ai" ? (
                        <Chip tone="brand">
                          <LuSparkles className="size-3" /> AI
                        </Chip>
                      ) : (
                        <Chip tone="green">
                          <LuLayers className="size-3" /> Composed
                        </Chip>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <IconBtn label="View" onClick={() => setView(course)}>
                          <LuEye className="size-4" />
                        </IconBtn>
                        <Link
                          href={`/admin/courses/new?edit=${course.id}`}
                          className="rounded-full p-2 text-ink-soft hover:bg-ink/5 hover:text-ink"
                          aria-label="Edit"
                          title="Edit"
                        >
                          <LuPencil className="size-4" />
                        </Link>
                        <Button size="sm" variant="secondary" onClick={() => setAssign(course)}>
                          <LuSend className="size-3.5" /> Assign
                        </Button>
                        <IconBtn label="Delete" danger onClick={() => setDel(course)}>
                          <LuTrash2 className="size-4" />
                        </IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {voice && <VoiceAssign onClose={() => setVoice(false)} onAssigned={reload} />}

      <AssignModal
        courseId={assign?.id ?? null}
        courseName={assign?.name}
        onClose={() => setAssign(null)}
        onAssigned={reload}
      />

      <Modal
        open={!!view}
        onClose={() => setView(null)}
        title={view?.name ?? ""}
        description={view?.description}
        size="lg"
      >
        <div className="space-y-3 pb-3">
          {view?.lessons.map((l, i) => (
            <div key={l.id} className="rounded-2xl bg-canvas p-4">
              <div className="font-semibold">
                Lesson {i + 1}: {l.title}
              </div>
              <ul className="mt-2 space-y-2">
                {l.topics.map((t) => (
                  <li key={t.id} className="text-sm">
                    <span className="font-semibold text-emerald-700">{t.title}</span>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-soft">
                      {t.questions.map((q, qi) => (
                        <li key={qi}>{q}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!del}
        title="Delete course?"
        message={<>“{del?.name}” will be removed from the library and from every learner&apos;s My Courses.</>}
        confirmLabel="Delete"
        tone="danger"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDel(null)}
      />
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={
        danger
          ? "rounded-full p-2 text-rose-500 hover:bg-rose-50"
          : "rounded-full p-2 text-ink-soft hover:bg-ink/5 hover:text-ink"
      }
    >
      {children}
    </button>
  );
}
