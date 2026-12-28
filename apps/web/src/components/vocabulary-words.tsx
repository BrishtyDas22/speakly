"use client";

import { Words } from "./words";
import type { RepeatedWord } from "@/lib/roleplay-api";
import { ClipButton } from "./assessment-details";
import { WordArea } from "./word-popup";

const stamp = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The sentence with the repeated word marked. */
function Marked({ sentence, word }: { sentence: string; word: string }) {
  return (
    <>
      {sentence.split(new RegExp(`(\\b${word}\\b)`, "i")).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="rounded bg-amber-100 px-0.5 font-semibold text-amber-900">
            <Words text={part} />
          </mark>
        ) : (
          <Words key={i} text={part} />
        ),
      )}
    </>
  );
}

/**
 * Each word the learner leans on: where they said it, with their own audio, and what else they could say.
 * Without `audio` (the admin view) there are no play buttons and no pop-up.
 */
export function VocabularyWords({ chatId, words, audio }: { chatId: string; words: RepeatedWord[]; audio: boolean }) {
  return (
    <WordArea chatId={audio ? chatId : undefined} className="space-y-2">
      {words.map((w) => (
        <div key={w.word} className="space-y-2 rounded-lg border border-line bg-white p-2.5">
          <p>
            <span className="font-semibold">“{w.word}”</span>
            <span className="text-ink-faint">
              {" "}
              · {w.count} time{w.count === 1 ? "" : "s"} in {w.answers} answer{w.answers === 1 ? "" : "s"}
              {w.word.includes(" ") && " · one stronger word can say this"}
            </span>
          </p>
          <ul className="space-y-1.5">
            {w.uses.map((u, i) => (
              <li key={i} className="flex gap-2">
                <span className="w-7 shrink-0 text-xs text-ink-faint">Q{u.position}</span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p>
                    <Marked sentence={u.sentence} word={w.word} />
                  </p>
                  {u.start !== undefined && u.end !== undefined && (
                    <p className="flex items-center gap-2 text-xs text-ink-faint tabular-nums">
                      {stamp(u.start)}–{stamp(u.end)}
                      {audio && u.attemptId && (
                        <ClipButton
                          chatId={chatId}
                          attemptId={u.attemptId}
                          start={u.start}
                          end={u.end}
                          word={w.word}
                          label="Play"
                        />
                      )}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {w.alternatives.length > 0 && (
            <div className="rounded-lg bg-emerald-50 p-2">
              <p className="text-xs font-semibold text-emerald-900">
                Try instead{audio && " (tap a word for how to say it)"}
              </p>
              <ul className="mt-1 space-y-1">
                {w.alternatives.map((a) => (
                  <li key={a.word}>
                    {audio ? (
                      <button
                        type="button"
                        data-word={a.word}
                        className="font-semibold text-emerald-800 underline decoration-dotted underline-offset-2"
                      >
                        {a.word}
                      </button>
                    ) : (
                      <span className="font-semibold text-emerald-800">{a.word}</span>
                    )}
                    {a.example && <span className="text-ink-soft"> – {a.example}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </WordArea>
  );
}
