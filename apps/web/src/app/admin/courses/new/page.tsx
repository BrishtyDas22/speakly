"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowLeft, LuArrowUp, LuSave, LuSparkles, LuWandSparkles } from "react-icons/lu";
import { AiBubble, ChatLayout, TypingIndicator, UserBubble } from "@/components/chat-layout";
import { CourseTree } from "@/components/course-tree";
import { Button } from "@/components/ui/primitives";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useSearchParam } from "@/lib/hooks";
import { courseAdminApi } from "@/lib/courses-api";
import { adminApi, type CourseDraft } from "@/lib/mock/api";
import { LessonGapField } from "../_components/lesson-gap-field";
import { LessonNotesField } from "../_components/lesson-notes-field";
import { LessonVideoField } from "../_components/lesson-video-field";
import { LessonWordsField } from "../_components/lesson-words-field";

interface Msg {
  from: "ai" | "admin";
  text: string;
}

const SUGGESTIONS = [
  "Build a 4-lesson course on job interviews for B1 level",
  "Build a 3-lesson course on customer support calls for B2 level",
  "Build a 2-lesson course on small talk at work for A2 level",
];

export default function AiCourseBuilderPage() {
  const router = useRouter();
  const toast = useToast();
  const editId = useSearchParam("edit");
  const [draft, setDraft] = useState<CourseDraft | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [flash, setFlash] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  useEffect(() => {
    if (editId === undefined) return;
    if (!editId) {
      setMessages([
        {
          from: "ai",
          text: "Hi! Describe the course you want — topic, number of lessons and level — and I'll draft it on the right.",
        },
      ]);
      return;
    }
    setLoadingEdit(true);
    courseAdminApi
      .course(editId)
      .then((c) => {
        setDraft({ id: c.id, name: c.name, description: c.description, lessons: c.lessons });
        setMessages([
          { from: "ai", text: `Editing “${c.name}”. Tell me what to change, or edit the preview directly.` },
        ]);
      })
      .catch((e: Error) => setLoadError(e.message))
      .finally(() => setLoadingEdit(false));
  }, [editId]);

  const send = async (prompt: string) => {
    const p = prompt.trim();
    if (!p || thinking) return;
    setText("");
    setMessages((m) => [...m, { from: "admin", text: p }]);
    setThinking(true);
    try {
      const res = await adminApi.aiBuild(p, draft);
      setMessages((m) => [...m, { from: "ai", text: res.reply }]);
      if (res.draft && res.draft !== draft) {
        setDraft(res.draft);
        setFlash((f) => f + 1);
      }
    } catch (e) {
      setMessages((m) => [
        ...m,
        { from: "ai", text: `Sorry — ${e instanceof Error ? e.message : "something went wrong"}` },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await courseAdminApi.saveCourse({ ...draft, builtWith: "ai" });
      toast(draft.id ? "Course updated" : "Course saved to the library");
      router.push("/admin/courses");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't save.", "error");
      setSaving(false);
    }
  };

  const valid = !!draft && draft.name.trim() !== "" && draft.lessons.length > 0;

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
          <h1 className="font-display text-xl font-semibold tracking-tight">
            {editId ? "Edit course" : "AI Course Builder"}
          </h1>
        </div>
        <Button onClick={save} disabled={!valid} loading={saving}>
          <LuSave className="size-4" /> Save course
        </Button>
      </div>

      {loadError ? (
        <div className="card">
          <ErrorState message={loadError} />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <ChatLayout
            className="h-[calc(100vh-12rem)]"
            scrollKey={`${messages.length}-${thinking}`}
            header={
              <div className="flex items-center gap-2">
                <LuSparkles className="size-5 text-brand-600" />
                <span className="font-display text-base font-semibold">Chat with AI</span>
              </div>
            }
            input={
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(text);
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(text);
                    }
                  }}
                  rows={1}
                  placeholder={draft ? "e.g. add 2 more questions to lesson 2" : "Describe the course you want…"}
                  className="max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-ink/10 bg-canvas/60 px-4 py-3 text-sm focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none"
                />
                <Button
                  type="submit"
                  size="lg"
                  className="size-12 px-0"
                  disabled={!text.trim() || thinking}
                  aria-label="Send"
                >
                  <LuArrowUp className="size-5" />
                </Button>
              </form>
            }
          >
            <div className="space-y-4">
              {messages.map((m, i) =>
                m.from === "ai" ? <AiBubble key={i}>{m.text}</AiBubble> : <UserBubble key={i}>{m.text}</UserBubble>,
              )}
              {thinking && <TypingIndicator />}
              {!draft && !thinking && messages.length <= 1 && !editId && (
                <div className="space-y-2 pt-2 pl-10">
                  <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">Try one of these</p>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="block w-full rounded-xl bg-white px-4 py-2.5 text-left text-sm font-medium ring-1 ring-ink/10 transition hover:ring-brand-300"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </ChatLayout>

          <section className="card flex h-[calc(100vh-12rem)] min-h-[520px] flex-col overflow-hidden">
            <div className="flex min-h-16 items-center justify-between border-b border-line px-5">
              <span className="font-display text-base font-semibold">Preview</span>
              <span className="text-xs font-medium text-ink-faint">Click any text to edit</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-canvas/40 p-5">
              {loadingEdit ? (
                <div className="space-y-3">
                  <Skeleton className="h-8 w-2/3" />
                  <Skeleton className="h-40" />
                  <Skeleton className="h-40" />
                </div>
              ) : draft ? (
                <CourseTree
                  draft={draft}
                  onChange={setDraft}
                  flash={flash}
                  renderLessonExtra={(li) => (
                    <div className="space-y-2">
                      <LessonNotesField
                        notes={draft.lessons[li].notes}
                        onChange={(notes) =>
                          setDraft({
                            ...draft,
                            lessons: draft.lessons.map((l, i) => (i === li ? { ...l, notes } : l)),
                          })
                        }
                      />
                      <LessonVideoField
                        video={draft.lessons[li].video}
                        lessonTitle={draft.lessons[li].title}
                        onChange={(video) =>
                          setDraft({
                            ...draft,
                            lessons: draft.lessons.map((l, i) => (i === li ? { ...l, video } : l)),
                          })
                        }
                      />
                      <LessonGapField
                        text={draft.lessons[li].gapExercise}
                        onChange={(gapExercise) =>
                          setDraft({
                            ...draft,
                            lessons: draft.lessons.map((l, i) => (i === li ? { ...l, gapExercise } : l)),
                          })
                        }
                      />
                      <LessonWordsField
                        key={draft.lessons[li].id}
                        words={draft.lessons[li].words}
                        onChange={(words) =>
                          setDraft({
                            ...draft,
                            lessons: draft.lessons.map((l, i) => (i === li ? { ...l, words } : l)),
                          })
                        }
                      />
                    </div>
                  )}
                />
              ) : (
                <EmptyState
                  icon={LuWandSparkles}
                  title="Your course will appear here"
                  description="Course → Lesson → Topic → Question. Nothing is visible to users until you save."
                />
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
