"use client";

import { useEffect, useState } from "react";
import { LuCircleAlert, LuRefreshCw, LuSparkles } from "react-icons/lu";
import { missingAnswers, savedCoaching, watchCoaching, type CoachState } from "@/lib/coach";
import type { Report } from "@/lib/types";
import { diffWords } from "@/lib/word-diff";
import { AnswerPractice } from "./answer-practice";
import { FluencyCard } from "./fluency-card";
import { MarkedWords } from "./marked-words";
import { Button, Spinner } from "./ui/primitives";

/** The fluency card, plus the personal coaching that loads after the report is shown. */
export function FluencyReport({ report, readOnly }: { report: Report; readOnly?: boolean }) {
  const [state, setState] = useState<CoachState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const saved = savedCoaching(report);
  // Read-only views (admin) only show what is already saved.
  const needed = !saved && !readOnly && !!report.timedWords?.length;

  useEffect(() => {
    if (needed) return watchCoaching(report, setState);
    // The report object is the same report while its id is the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report.id, needed, attempt]);

  const coaching = saved ?? state;
  const running = needed && (!state || state.status === "running");
  const error = needed && state?.status === "failed" ? state.error : null;
  const answered = coaching?.answered;
  const missing = missingAnswers(answered);
  const questions = report.questions.map((q) => q.question);

  const status = running ? (
    <p className="flex items-center gap-2 text-xs text-ink-faint" role="status">
      <Spinner className="size-3.5" />
      {coaching?.tips ? "Writing your better answer…" : "Looking at your sentences…"} This takes about half a minute.
    </p>
  ) : error ? (
    <div className="flex flex-wrap items-center gap-3" role="alert">
      <p className="text-xs text-amber-700">{error}</p>
      <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
        <LuRefreshCw className="size-3.5" /> Retry
      </Button>
    </div>
  ) : null;

  // No analysis is shown before we know that at least one question was answered.
  if (running && !answered) {
    return (
      <section className="card p-6">
        <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
          <Spinner className="size-4" /> Checking your answers…
        </p>
      </section>
    );
  }
  if (missing.all) {
    return (
      <MissingAnswers
        title="You did not answer the questions"
        note="We could not find an answer to any of these questions, so we did not analyse your recording. Please answer them and record again."
        numbers={missing.numbers}
        questions={questions}
      />
    );
  }

  return (
    <>
      {missing.numbers.length > 0 && (
        <MissingAnswers
          title="Some questions have no answer"
          note="We could not find an answer to these questions. If you like, answer them and record again."
          numbers={missing.numbers}
          questions={questions}
        />
      )}
      {error && !answered && (
        <p className="text-xs text-ink-faint">We could not check if you answered the questions.</p>
      )}
      <FluencyCard fluency={report.fluency!} coachTips={coaching?.tips ?? null} coachStatus={status} />
      {coaching?.answers && <BetterAnswers answers={coaching.answers} readOnly={readOnly} />}
    </>
  );
}

function MissingAnswers({
  title,
  note,
  numbers,
  questions,
}: {
  title: string;
  note: string;
  numbers: number[];
  questions: string[];
}) {
  return (
    <section className="card flex gap-3 border-sun-200 bg-sun-100/50 p-5" role="alert">
      <LuCircleAlert className="mt-0.5 size-5 shrink-0 text-sun-600" />
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="mt-1 text-[13px] text-ink-soft">{note}</p>
        <ul className="mt-3 space-y-1.5 text-[13px] text-ink">
          {numbers.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="font-semibold text-sun-700">Q{n}</span>
              {questions[n - 1]}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function BetterAnswers({ answers, readOnly }: { answers: NonNullable<CoachState["answers"]>; readOnly?: boolean }) {
  // Unanswered questions are listed in the notice above; nothing is made up for them.
  const answered = answers.map((a, i) => ({ ...a, number: i + 1 })).filter((a) => a.answered);
  if (answered.length === 0) return null;
  return (
    <section className="card animate-rise p-6">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        <LuSparkles className="size-4 text-brand-600" /> Say it better
      </h2>
      <p className="mt-0.5 text-xs text-ink-faint">
        Your own answer, said fluently. Crossed-out words can go; highlighted words are new. Written by AI, so check it.
      </p>
      <ol className="mt-4 space-y-5">
        {answered.map((a) => {
          const diff = diffWords(a.said, a.better);
          return (
            <li key={a.number}>
              <p className="text-[13px] font-semibold">
                <span className="mr-2 text-brand-700">Q{a.number}</span>
                {a.question}
              </p>
              <div className="mt-2 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-line p-4">
                  <p className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">You said</p>
                  <p className="mt-2 text-sm leading-7 text-ink-soft">
                    <MarkedWords words={diff.said} kind="removed" />
                  </p>
                </div>
                <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
                  <p className="text-[11px] font-semibold tracking-wide text-brand-700 uppercase">Better</p>
                  <p className="mt-2 text-sm leading-7 text-ink">
                    <MarkedWords words={diff.better} kind="added" />
                  </p>
                  {!readOnly && <AnswerPractice better={a.better} />}
                </div>
              </div>
              {a.add.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {a.add.map((idea) => (
                    <li key={idea} className="rounded-full bg-canvas px-3 py-1 text-xs text-ink-soft">
                      + {idea}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
