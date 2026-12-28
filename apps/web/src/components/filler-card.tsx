"use client";

import { Words } from "./words";
import { LuMessageCircle } from "react-icons/lu";
import { useEffect, useState } from "react";
import { fillerReport, splitFillers, type FillerAnswer, retryProblem } from "@/lib/filler-words";
import { widen } from "@/lib/sentence-clips";
import { Breakdown } from "./assessment-details";
import { SentenceClip } from "./sentence-clip";
import { listRetries, type SavedRetry } from "@/lib/roleplay-api";
import { RetryPractice } from "./retry-practice";
import { Chip } from "./ui/primitives";

/** An answer with this many fillers is worth saying again. */
const RETRY_FROM = 2;

/** How many "um"s and "uh"s, which ones, where, and what to try. Not part of any score. */
export function FillerCard({
  turns,
  heard,
  fromModel,
  chatId,
}: {
  turns: FillerAnswer[];
  heard: number;
  fromModel: boolean;
  /** The learner's chat, for practising again; missing in the admin view. */
  chatId?: string;
}) {
  const f = fillerReport(turns, heard);
  return (
    <section className="card animate-rise p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          <LuMessageCircle className="size-4 text-ink-faint" /> Filler words
        </h2>
        <div className="text-base font-semibold tabular-nums">
          {f.total}
          <span className="text-xs font-medium text-ink-faint"> used</span>
        </div>
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        {f.total === 0
          ? "No “um” or “uh” was heard in your answers."
          : f.per100Words !== null && `About ${f.per100Words} in every 100 words.`}
      </p>
      {f.words.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {f.words.map((w) => (
            <li key={w.word} className="rounded-full bg-amber-100 px-2.5 py-1 text-[13px] font-medium text-amber-900">
              {w.word} × {w.count}
            </li>
          ))}
        </ul>
      )}
      {chatId && <Practice chatId={chatId} answers={f.answers.filter((a) => a.count >= RETRY_FROM)} />}
      {f.answers.length > 0 && (
        <Breakdown>
          <p className="font-semibold">How to improve</p>
          <ul className="list-disc space-y-1 pl-4">
            {f.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <p className="pt-1 font-semibold">Where you used them</p>
          {f.answers.flatMap((a) =>
            // older reports have no sentences: the whole answer is shown, without a clip
            widen(a.sentences ?? [{ sentence: a.answer }])
              .filter((u) => splitFillers(u.sentence).length > 1)
              .map((u, n) => (
                <div key={`${a.position}-${n}`} className="flex gap-2">
                  <Chip>Q{a.position}</Chip>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p>
                      {splitFillers(u.sentence).map((part, i) =>
                        i % 2 ? (
                          <mark key={i} className="rounded bg-amber-100 px-1 font-semibold text-amber-900">
                            <Words text={part} />
                          </mark>
                        ) : (
                          <Words key={i} text={part} />
                        ),
                      )}
                    </p>
                    <SentenceClip use={u} chatId={chatId} />
                  </div>
                </div>
              )),
          )}
        </Breakdown>
      )}
      <p className="mt-3 border-t border-line pt-3 text-[11px] text-ink-faint">
        {f.unlisted > 0 && `Heard in the audio but not written in the text: ${f.unlisted}. `}
        {fromModel
          ? "Counted from your audio. It is an estimate and is not part of your score."
          : "Speech to text hides many fillers, so you may have said more."}{" "}
        Words like “like” or “you know” are not counted.
      </p>
    </section>
  );
}

/** One practice recorder at a time, so the page stays short; the worst answer comes first. */
function Practice({ chatId, answers }: { chatId: string; answers: (FillerAnswer & { count: number })[] }) {
  const worst = [...answers].sort((a, b) => b.count - a.count)[0];
  const [picked, setPicked] = useState<number | null>(null);
  const [saved, setSaved] = useState<SavedRetry[]>([]);
  useEffect(() => {
    let gone = false;
    // without the history the learner can still practise, so a failure here is not shown
    listRetries(chatId).then(
      (all) => !gone && setSaved(all),
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [chatId]);
  const answer = answers.find((a) => a.position === picked) ?? worst;
  if (!answer) return null;
  return (
    <div className="mt-3 space-y-2">
      {answers.length > 1 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
          Practise:
          {answers.map((a) => (
            <button
              key={a.position}
              type="button"
              aria-pressed={a.position === answer.position}
              onClick={() => setPicked(a.position)}
              className="rounded-full border border-line px-2 py-0.5 aria-pressed:bg-brand-600 aria-pressed:text-white"
            >
              Q{a.position} ({a.count})
              {saved.some((r) => r.position === a.position && !retryProblem(r.transcript, a.answer, a.question)) &&
                " ✓"}
            </button>
          ))}
        </p>
      )}
      <RetryPractice
        key={answer.position}
        chatId={chatId}
        position={answer.position}
        question={answer.question}
        before={answer.count}
        answer={answer.answer}
        past={saved.filter((r) => r.position === answer.position)}
        onSaved={(r) => setSaved((all) => [...all.filter((x) => x.id !== r.id), r])}
      />
    </div>
  );
}
