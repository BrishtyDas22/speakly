"use client";

import { LuBookOpen, LuCheck, LuMic, LuSquare } from "react-icons/lu";
import { Tip } from "./tip";
import { Words } from "./words";
import { useEffect, useRef, useState } from "react";
import { createSpeechRecognition, type SpeechRec } from "./mic-recorder";
import type { GrammarLesson } from "@/lib/roleplay-api";
import { pauseAll } from "@/lib/playback";
import { useMounted } from "@/lib/hooks";
import { micError, plain, saidIt } from "@/lib/spoken-blank";
import { stopSpeaking } from "@/lib/voice";

/** True once it is known that this browser cannot listen, so the drill is typed instead. */
const useTyping = (): boolean => useMounted() && !createSpeechRecognition();

/** The rule behind one correction, two examples of it and a short fill-in-the-blank drill, spoken where possible. */
export function GrammarRule({ lesson }: { lesson: GrammarLesson }) {
  const typing = useTyping();
  if (lesson.note)
    return (
      <p className="rounded-lg border border-line bg-white p-2.5 text-ink-soft">
        <span className="font-semibold">You can ignore this change. </span>
        {lesson.note}
      </p>
    );
  return (
    <div className="space-y-2.5">
      {lesson.better && (
        <p>
          <span className="font-semibold">Better correction: </span>
          <Words text={lesson.better} />
        </p>
      )}
      <Tip tone="brand" Icon={LuBookOpen} title={`Rule: ${lesson.rule}`}>
        <p>{lesson.explanation}</p>
        {lesson.examples.length > 0 && (
          <ul className="mt-1.5 space-y-1 text-ink-soft">
            {lesson.examples.map((e) => (
              <li key={e} className="flex gap-1.5">
                <LuCheck className="mt-1 size-3 shrink-0 text-emerald-600" aria-hidden />
                {e}
              </li>
            ))}
          </ul>
        )}
      </Tip>
      {lesson.drills.length > 0 && (
        <div className="space-y-2 rounded-xl border border-dashed border-brand-300 bg-white p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
            <LuMic className="size-3.5" aria-hidden />{" "}
            {typing ? "Try it: type the missing word" : "Try it: say the sentence with the missing word"}
          </p>
          {lesson.drills.map((d) => (
            <Blank key={d.sentence} {...d} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Words that leave nothing to work out if they are printed next to their own blank. */
const GIVEAWAY =
  /^(a|an|the|for|since|as|to|of|in|on|at|by|with|from|than|it|they|he|she|we|i|you|and|but|so|because)$/i;

/** A verb in its own brackets is a normal exercise ("did not ___ (sleep)"); "___ six months (for)" is not. */
const bracket = (hint: string, answer: string, same: boolean): string =>
  same && GIVEAWAY.test(answer.trim()) ? `starts with “${answer.trim()[0]}”` : hint;

function Blank({ sentence, answer, hint }: GrammarLesson["drills"][number]) {
  const [heard, setHeard] = useState("");
  const [result, setResult] = useState<"right" | "wrong" | "shown" | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognizer = useRef<SpeechRec | null>(null);
  const typing = useTyping();
  const [typed, setTyped] = useState("");
  const [before, after] = sentence.split("___");

  // leaving the page must let go of the microphone
  useEffect(
    () => () => {
      if (recognizer.current) recognizer.current.onresult = null;
      recognizer.current?.stop();
    },
    [],
  );

  const listen = () => {
    const sr = createSpeechRecognition();
    if (!sr) return;
    pauseAll(); // or the microphone would hear the playback
    stopSpeaking();
    setError(null);
    setResult(null);
    setHeard("");
    sr.lang = "en-US";
    sr.continuous = false;
    sr.interimResults = false;
    let got = false;
    sr.onresult = (e) => {
      got = true;
      const said = e.results[e.resultIndex][0].transcript.trim();
      setHeard(said);
      setResult(saidIt(said, sentence, answer) ? "right" : "wrong");
    };
    let failed = false;
    sr.onerror = (e) => {
      const message = micError(e.error);
      if (!message) return; // silence: onend says that nothing was heard
      failed = true;
      setError(message);
    };
    sr.onend = () => {
      setListening(false);
      if (!got && !failed) setError("Nothing was heard. Try again.");
    };
    recognizer.current = sr;
    sr.start();
    setListening(true);
  };

  if (typing)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) setResult(plain(typed) === plain(answer) ? "right" : "wrong");
        }}
        className="space-y-1"
      >
        <p>
          {before}
          <input
            value={result === "shown" ? answer : typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setResult(null);
            }}
            aria-label={`Missing word in: ${sentence}`}
            autoComplete="off"
            className="mx-1 w-28 rounded border border-line bg-white px-1.5 py-0.5"
          />
          {after}
          {hint && <span className="text-ink-faint"> ({bracket(hint, answer, plain(hint) === plain(answer))})</span>}
        </p>
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <button type="submit" className="cursor-pointer font-semibold text-brand-700 underline">
            Check
          </button>
          <span role="status" className={result === "right" ? "font-semibold text-emerald-700" : "text-rose-700"}>
            {result === "right" && "Correct!"}
            {result === "wrong" && "Not yet, try again."}
          </span>
          {result === "wrong" && (
            <button
              type="button"
              onClick={() => setResult("shown")}
              className="cursor-pointer text-ink-faint underline"
            >
              Show answer
            </button>
          )}
        </p>
      </form>
    );

  return (
    <div className="space-y-1">
      <p>
        {before}
        <span className="mx-1 inline-block min-w-20 rounded-md border-b-2 border-brand-400 bg-brand-50 px-2 py-0.5 text-center font-semibold">
          {result === "right" || result === "shown" ? answer : "\u00a0"}
        </span>
        {after}
        {hint && <span className="text-ink-faint"> ({bracket(hint, answer, plain(hint) === plain(answer))})</span>}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={listening ? () => recognizer.current?.stop() : listen}
          aria-label={`${listening ? "Stop" : "Say the sentence"}: ${sentence}`}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full bg-brand-600 px-3.5 font-semibold text-white hover:bg-brand-700"
        >
          {listening ? <LuSquare className="size-3" /> : <LuMic className="size-3" />}
          {listening ? "Stop" : "Say it"}
        </button>
        <span role="status" className={result === "right" ? "font-semibold text-emerald-700" : "text-rose-700"}>
          {listening && <span className="text-ink-faint">Listening… say the whole sentence.</span>}
          {result === "right" && "Correct!"}
          {result === "wrong" && `Not yet, try again. Heard: “${heard}”`}
          {error}
        </span>
        {result === "wrong" && (
          <button type="button" onClick={() => setResult("shown")} className="cursor-pointer text-ink-faint underline">
            Show answer
          </button>
        )}
      </p>
    </div>
  );
}
