"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuArrowLeft, LuBookOpen, LuClapperboard, LuSparkles } from "react-icons/lu";
import { Button, PageHeader } from "@/components/ui/primitives";
import { useCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { courseAiApi, type LibraryKind } from "@/lib/course-ai-api";
import { COURSES_API_REAL } from "@/lib/courses-api";
import { AI_WORD_COUNT, wordsStatus } from "./_components/words-status";

type Mode = "words" | "library";

const KINDS: { id: LibraryKind; title: string; text: string }[] = [
  { id: "article", title: "Articles", text: "a, an and the" },
  { id: "tense", title: "Tenses", text: "past, present and future" },
];

const FIELD =
  "mt-1.5 w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none";

export default function CreateCoursePage() {
  const user = useCurrentUser();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("words");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<LibraryKind>("tense");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = wordsStatus(text);
  const canSend = !busy && COURSES_API_REAL && (mode === "library" || status.ready);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const course =
        mode === "words"
          ? await courseAiApi.fromWords(user.id, status.words)
          : await courseAiApi.fromLibrary(user.id, kind, topic.trim());
      router.push(`/app/courses/${course.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/app/courses" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <LuArrowLeft className="size-4" /> My Courses
      </Link>
      <PageHeader
        eyebrow="Learning path"
        title="Create my course"
        subtitle="Tell the AI what you want to practise. It builds a course just for you."
      />

      {!COURSES_API_REAL && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          This needs the real API. Set <code>NEXT_PUBLIC_COURSES_API=real</code> and start the API.
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2" role="tablist" aria-label="How to build the course">
        {(
          [
            {
              id: "words",
              icon: LuBookOpen,
              title: "From my words",
              text: `Give ${AI_WORD_COUNT} words. The course uses exactly those.`,
            },
            {
              id: "library",
              icon: LuClapperboard,
              title: "From video lessons",
              text: "Articles or tenses, built from our video lessons.",
            },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            disabled={busy}
            onClick={() => setMode(m.id)}
            className={cn(
              "card flex items-start gap-3 p-4 text-left transition",
              mode === m.id ? "ring-2 ring-brand-400" : "hover:ring-1 hover:ring-ink/20",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-canvas ring-1 ring-ink/10">
              <m.icon className="size-4" />
            </span>
            <span>
              <span className="block font-semibold">{m.title}</span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">{m.text}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="card p-5">
        {mode === "words" ? (
          <label className="block text-sm font-semibold">
            Your {AI_WORD_COUNT} words
            <textarea
              rows={6}
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
              placeholder={"airport\npassport\nluggage"}
              className={cn(FIELD, "resize-y font-normal")}
            />
            <span className="mt-1.5 flex items-center justify-between text-[13px] font-normal">
              <span className={status.ready ? "text-emerald-700" : "text-ink-soft"}>{status.hint}</span>
              <span className="font-semibold text-ink-faint">
                {status.words.length} / {AI_WORD_COUNT}
              </span>
            </span>
          </label>
        ) : (
          <div className="space-y-4">
            <fieldset disabled={busy}>
              <legend className="text-sm font-semibold">What do you want to learn?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {KINDS.map((k) => (
                  <label
                    key={k.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm",
                      kind === k.id ? "border-brand-400 bg-brand-50" : "border-ink/10",
                    )}
                  >
                    <input type="radio" name="kind" checked={kind === k.id} onChange={() => setKind(k.id)} />
                    <span>
                      <span className="font-semibold">{k.title}</span>
                      <span className="block text-[13px] text-ink-soft">{k.text}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold">
              Topic <span className="font-normal text-ink-faint">(optional)</span>
              <input
                value={topic}
                disabled={busy}
                maxLength={80}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={kind === "tense" ? "talking about the past" : "when to use the"}
                className={cn(FIELD, "font-normal")}
              />
            </label>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[13px] text-ink-soft">
            {busy ? "The AI is writing your course. This can take up to a minute." : ""}
          </span>
          <Button onClick={create} disabled={!canSend} loading={busy}>
            <LuSparkles className="size-4" /> Create course
          </Button>
        </div>
      </div>
    </div>
  );
}
