"use client";

import { useMemo, useState } from "react";
import { LuCheck, LuPencilLine, LuRotateCcw, LuX } from "react-icons/lu";
import { Button, Chip } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { parseGapText, scoreGaps, shuffled } from "./gap-text";

/** A fill-in-the-gaps exercise: pick the right word for each gap, then check. Client-only. */
export function LessonGapExercise({ lessonId, text }: { lessonId: string; text: string }) {
  const parts = useMemo(() => parseGapText(text), [text]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);

  const total = parts.filter((p) => p.kind === "gap").length;
  if (total === 0) return null;
  const answered = Object.keys(answers).length;
  const score = scoreGaps(parts, answers);

  return (
    <div className="px-2 pt-4">
      <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-ink/10">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
          <LuPencilLine className="size-4 text-brand-600" />
          <span className="flex-1">Fill in the gaps</span>
          {checked && (
            <Chip tone={score.correct === total ? "green" : "brand"}>
              {score.correct} of {total} correct
            </Chip>
          )}
        </div>
        <p className="text-sm leading-loose text-ink-soft">
          {parts.map((p, i) => {
            if (p.kind === "text") return <span key={i}>{p.text}</span>;
            const value = answers[p.index] ?? "";
            const right = value === p.answer;
            return (
              <span key={i} className="mx-0.5 inline-flex items-center gap-1 align-middle">
                <select
                  aria-label={`Gap ${p.index + 1}`}
                  value={value}
                  disabled={checked}
                  onChange={(e) => setAnswers({ ...answers, [p.index]: e.target.value })}
                  className={cn(
                    "rounded-lg border bg-white px-2 py-1 text-sm font-semibold text-ink focus:ring-2 focus:ring-brand-100 focus:outline-none",
                    checked ? (right ? "border-emerald-400" : "border-rose-400") : "border-ink/15",
                  )}
                >
                  <option value="">…</option>
                  {shuffled(p.options, `${lessonId}-${p.index}`).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                {checked &&
                  (right ? (
                    <LuCheck aria-label="Correct" className="size-4 text-emerald-600" />
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-600">
                      <LuX aria-hidden className="size-4" /> {p.answer}
                    </span>
                  ))}
              </span>
            );
          })}
        </p>
        <div className="mt-3 flex gap-2">
          {checked ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setAnswers({});
                setChecked(false);
              }}
            >
              <LuRotateCcw className="size-3.5" /> Try again
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={answered < total} onClick={() => setChecked(true)}>
              Check answers
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
