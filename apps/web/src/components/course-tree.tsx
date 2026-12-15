"use client";

import { LuBookOpen, LuMessageCircleQuestion, LuPlus, LuTrash2 } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { uid } from "@/lib/mock/generate";
import type { CourseDraft } from "@/lib/mock/api";

/** Text that looks like text but is directly editable. */
export function EditableText({
  value,
  onChange,
  className,
  placeholder,
  multiline,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  const cls = cn(
    "w-full rounded-lg bg-transparent px-1.5 py-0.5 -mx-1.5 transition outline-none hover:bg-ink/[0.04] focus:bg-white focus:ring-2 focus:ring-brand-300",
    className,
  );
  return multiline ? (
    <textarea
      rows={2}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cn(cls, "resize-none")}
    />
  ) : (
    <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cls} />
  );
}

/** Course → Lesson → Topic → Question tree, editable in place. */
export function CourseTree({
  draft,
  onChange,
  flash,
  renderLessonExtra,
}: {
  draft: CourseDraft;
  onChange: (d: CourseDraft) => void;
  flash?: number;
  /** Optional extra content at the top of each lesson (e.g. the lesson video field) */
  renderLessonExtra?: (lessonIndex: number) => React.ReactNode;
}) {
  const update = (fn: (d: CourseDraft) => void) => {
    const next: CourseDraft = JSON.parse(JSON.stringify(draft));
    fn(next);
    onChange(next);
  };
  const totalQ = draft.lessons.reduce((s, l) => s + l.topics.reduce((a, t) => a + t.questions.length, 0), 0);

  return (
    <div key={flash} className="animate-flash space-y-4 rounded-2xl">
      <div>
        <EditableText
          value={draft.name}
          onChange={(v) =>
            update((d) => {
              d.name = v;
            })
          }
          className="font-display text-xl font-semibold"
          placeholder="Course name"
        />
        <EditableText
          value={draft.description}
          onChange={(v) =>
            update((d) => {
              d.description = v;
            })
          }
          className="mt-1 text-sm text-ink-soft"
          placeholder="Short description"
          multiline
        />
        <p className="mt-1 text-xs font-semibold text-ink-faint">
          {draft.lessons.length} lessons · {draft.lessons.reduce((s, l) => s + l.topics.length, 0)} topics · {totalQ}{" "}
          questions
        </p>
      </div>
      {draft.lessons.map((lesson, li) => (
        <div key={lesson.id} className="rounded-2xl bg-white ring-1 ring-ink/[0.07]">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-semibold text-white">
              {li + 1}
            </span>
            <EditableText
              value={lesson.title}
              onChange={(v) =>
                update((d) => {
                  d.lessons[li].title = v;
                })
              }
              className="font-semibold"
            />
            <button
              onClick={() =>
                update((d) => {
                  d.lessons.splice(li, 1);
                })
              }
              className="rounded-full p-1.5 text-ink-faint hover:bg-rose-50 hover:text-rose-600"
              aria-label="Delete lesson"
            >
              <LuTrash2 className="size-4" />
            </button>
          </div>
          <div className="space-y-3 p-3">
            {renderLessonExtra?.(li)}
            {lesson.topics.map((topic, ti) => (
              <div key={topic.id} className="rounded-xl bg-canvas/70 p-3">
                <div className="flex items-center gap-2">
                  <LuBookOpen className="size-4 shrink-0 text-emerald-600" />
                  <EditableText
                    value={topic.title}
                    onChange={(v) =>
                      update((d) => {
                        d.lessons[li].topics[ti].title = v;
                      })
                    }
                    className="text-sm font-semibold"
                  />
                  <button
                    onClick={() =>
                      update((d) => {
                        d.lessons[li].topics.splice(ti, 1);
                      })
                    }
                    className="rounded-full p-1 text-ink-faint hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete topic"
                  >
                    <LuTrash2 className="size-3.5" />
                  </button>
                </div>
                <ul className="mt-2 space-y-1 pl-6">
                  {topic.questions.map((q, qi) => (
                    <li key={qi} className="group flex items-start gap-2">
                      <LuMessageCircleQuestion className="mt-1.5 size-3.5 shrink-0 text-ink-faint" />
                      <EditableText
                        value={q}
                        onChange={(v) =>
                          update((d) => {
                            d.lessons[li].topics[ti].questions[qi] = v;
                          })
                        }
                        className="text-[13px]"
                      />
                      <button
                        onClick={() =>
                          update((d) => {
                            d.lessons[li].topics[ti].questions.splice(qi, 1);
                          })
                        }
                        className="rounded-full p-1 text-ink-faint opacity-0 group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 focus:opacity-100"
                        aria-label="Delete question"
                      >
                        <LuTrash2 className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() =>
                    update((d) => {
                      d.lessons[li].topics[ti].questions.push("New question");
                    })
                  }
                  className="mt-1 ml-6 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                >
                  <LuPlus className="size-3" /> Question
                </button>
              </div>
            ))}
            <button
              onClick={() =>
                update((d) => {
                  d.lessons[li].topics.push({ id: uid("t"), title: "New topic", questions: ["New question"] });
                })
              }
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              <LuPlus className="size-3" /> Topic
            </button>
          </div>
        </div>
      ))}
      <button
        onClick={() =>
          update((d) => {
            d.lessons.push({
              id: uid("l"),
              title: "New lesson",
              topics: [{ id: uid("t"), title: "New topic", questions: ["New question"] }],
            });
          })
        }
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ink/10 py-3 text-sm font-semibold text-ink-soft hover:border-brand-300 hover:text-brand-700"
      >
        <LuPlus className="size-4" /> Add lesson
      </button>
    </div>
  );
}
