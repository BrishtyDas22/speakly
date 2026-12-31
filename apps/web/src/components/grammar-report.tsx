"use client";

import { useState } from "react";
import { LuCircleCheck, LuMic, LuSquare } from "react-icons/lu";
import {
  markMistakes,
  saidSentence,
  type GrammarCheck,
  type GrammarMistake,
  type GrammarSentence,
} from "@/lib/grammar-check";
import { checkGrammarAudio } from "@/lib/mock/api";
import { pauseAll } from "@/lib/playback";
import { AudioPlayer } from "./audio-player";
import { useRecorder } from "./mic-recorder";
import { Button, Spinner } from "./ui/primitives";

/** What was said with the mistakes in red, then for each sentence the fix, the reason and spoken practice. */
export function GrammarReport({
  grammar,
  audio,
  practise,
}: {
  grammar: GrammarCheck;
  audio?: { url: string | null; durationSec: number } | null;
  practise: boolean;
}) {
  const all = grammar.sentences.flatMap((s) => s.mistakes.map((m) => ({ ...m, at: s.start + m.offset })));
  return (
    <div className="space-y-5">
      <section className="card p-5">
        <h2 className="text-[15px] font-semibold">What you said</h2>
        <p className="mb-3 text-xs text-ink-faint">
          {all.length === 0
            ? "No grammar mistake was found."
            : `${all.length} grammar ${all.length === 1 ? "mistake" : "mistakes"} marked in red.`}{" "}
          “Um” and “uh” are left out.
        </p>
        <p className="text-sm leading-7 text-ink">
          <Marked text={grammar.text} mistakes={all} />
        </p>
        {audio && audio.durationSec > 0 && (
          <div className="mt-3">
            <AudioPlayer url={audio.url} durationSec={audio.durationSec} seekable />
          </div>
        )}
      </section>

      {grammar.sentences.map((sentence) => (
        <SentenceCard key={sentence.start} sentence={sentence} practise={practise} />
      ))}
    </div>
  );
}

function Marked({ text, mistakes }: { text: string; mistakes: (GrammarMistake & { at: number })[] }) {
  return markMistakes(text, mistakes).map((part, i) =>
    part.mistake ? (
      <mark
        key={i}
        className="rounded bg-rose-50 px-0.5 font-semibold text-rose-700 underline decoration-rose-500 decoration-2 underline-offset-4"
      >
        {part.text}
      </mark>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

function SentenceCard({ sentence, practise }: { sentence: GrammarSentence; practise: boolean }) {
  // One set of new sentences per kind of mistake, even when the sentence has two of the same kind.
  const drills = [...new Map(sentence.mistakes.flatMap((m) => m.drills).map((d) => [d.answer, d])).values()];
  const fixed = sentence.corrected !== sentence.said;
  return (
    <section className="card space-y-3 p-5 text-sm">
      <p>
        <span className="mr-2 text-xs font-semibold text-ink-faint">You said</span>
        <Marked text={sentence.said} mistakes={sentence.mistakes.map((m) => ({ ...m, at: m.offset }))} />
      </p>
      {fixed && (
        <p>
          <span className="mr-2 text-xs font-semibold text-ink-faint">Correct</span>
          <span className="font-semibold text-emerald-700">{sentence.corrected}</span>
        </p>
      )}
      <ul className="space-y-2">
        {sentence.mistakes.map((m) => (
          <li key={m.offset} className="rounded-lg bg-canvas px-3 py-2.5">
            <p className="font-semibold">
              <span className="text-rose-700 line-through">{m.said}</span>
              {m.correct && <span className="text-emerald-700"> → {m.correct}</span>}
              <span className="ml-2 text-xs font-medium text-ink-faint">{m.title}</span>
            </p>
            <p className="mt-0.5 text-[13px] text-ink-soft">{m.why}</p>
          </li>
        ))}
      </ul>
      {practise && fixed && (
        <div className="space-y-3 rounded-xl border border-dashed border-brand-300 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
            <LuMic className="size-3.5" aria-hidden /> Practise by speaking
          </p>
          <SayIt prompt={`Say your sentence again, correctly: “${sentence.said}”`} answer={sentence.corrected} />
          {drills.map((d) => (
            <SayIt key={d.answer} prompt={`Say the whole sentence: ${d.prompt}`} answer={d.answer} />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * One spoken exercise. The recording is read the same way as the answer, so a mistake stays a mistake.
 * `answer` is the sentence to say; `isRight` replaces the word-for-word check for open exercises.
 */
export function SayIt({
  prompt,
  answer,
  isRight = (heard) => saidSentence(heard, answer),
}: {
  prompt: string;
  answer: string;
  isRight?: (heard: string) => boolean;
}) {
  const [heard, setHeard] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const right = heard !== null && isRight(heard);

  const recorder = useRecorder(async (recording) => {
    setChecking(true);
    setError(null);
    try {
      setHeard(await checkGrammarAudio(recording).then((r) => r.grammar.text));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check your answer. Please try again.");
    } finally {
      setChecking(false);
      if (recording.url) URL.revokeObjectURL(recording.url);
    }
  });
  const recording = recorder.status === "recording";

  return (
    <div className="space-y-1.5">
      <p>{prompt}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={recording ? "danger" : "secondary"}
          disabled={checking || recorder.status === "requesting"}
          onClick={() => {
            if (recording) return recorder.stop();
            pauseAll(); // or the microphone would hear the playback
            setHeard(null);
            void recorder.start();
          }}
        >
          {recording ? <LuSquare className="size-3 fill-current" /> : <LuMic className="size-3.5" />}
          {recording ? "Stop" : "Say it"}
        </Button>
        {checking && (
          <span className="flex items-center gap-1.5 text-xs text-ink-soft">
            <Spinner className="size-3.5" /> Checking…
          </span>
        )}
        {!right && !shown && answer && (
          <button type="button" onClick={() => setShown(true)} className="text-xs text-ink-faint underline">
            Show answer
          </button>
        )}
      </div>
      <p role="status" className="text-xs">
        {right && (
          <span className="flex items-center gap-1 font-semibold text-emerald-700">
            <LuCircleCheck className="size-3.5" /> Correct!
          </span>
        )}
        {heard !== null && !right && <span className="text-rose-700">Not yet. We heard: “{heard}”</span>}
        {recorder.status === "denied" && <span className="text-rose-700">Allow the microphone and try again.</span>}
        {recorder.tooShort && <span className="text-rose-700">Too short. Say the whole sentence.</span>}
        {error && <span className="text-rose-700">{error}</span>}
      </p>
      {shown && !right && <p className="text-xs font-semibold text-emerald-700">{answer}</p>}
    </div>
  );
}
