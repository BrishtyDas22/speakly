"use client";

import { Words } from "./words";
import { useEffect, useRef, useState } from "react";
import { LuMic, LuSquare } from "react-icons/lu";
import { retryProblem, splitFillers } from "@/lib/filler-words";
import { fetchRetryAudio, saveRetry, type SavedRetry } from "@/lib/roleplay-api";
import { pauseAll } from "@/lib/playback";
import { toWav } from "@/lib/wav";
import { PlayButton } from "./play-button";

const MAX_SECONDS = 90;

type State = "idle" | "starting" | "recording" | "checking";

const fillersIn = (r: SavedRetry): number => r.fillers ?? splitFillers(r.transcript).length >> 1;

const Highlighted = ({ text }: { text: string }) =>
  splitFillers(text).map((part, i) =>
    i % 2 ? (
      <mark key={i} className="rounded bg-amber-100 px-1 font-semibold text-amber-900">
        <Words text={part} />
      </mark>
    ) : (
      <Words key={i} text={part} />
    ),
  );

/** One saved attempt: when, how many fillers, and the learner's recording. */
function PastTry({ chatId, attempt, counts }: { chatId: string; attempt: SavedRetry; counts: boolean }) {
  const count = fillersIn(attempt);
  const when = new Date(attempt.createdAt).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <li className="space-y-1">
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium">{counts ? `${count} filler${count === 1 ? "" : "s"}` : "Not counted"}</span>
        <span className="text-ink-faint">{when}</span>
        <PlayButton
          load={() => fetchRetryAudio(chatId, attempt.id)}
          label="Play"
          describe={`your practice from ${when}`}
        />
      </p>
      <p className="text-ink-soft">
        <Highlighted text={attempt.transcript} />
      </p>
    </li>
  );
}

/** Record one answer again and see how many fillers it had. Saved as practice: no score changes. */
export function RetryPractice(props: {
  chatId: string;
  position: number;
  question: string;
  before: number;
  /** What was said the first time; a try much shorter or about something else is not compared. */
  answer: string;
  /** Saved attempts for this question, oldest first. */
  past: SavedRetry[];
  onSaved: (attempt: SavedRetry) => void;
}) {
  const [state, setState] = useState<State>("idle");
  /** True after a try made now, to show how it compares with the report. */
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);

  // leaving the page must let go of the microphone
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(limit.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const latest = props.past.at(-1);
  const problem = (r: SavedRetry) => retryProblem(r.transcript, props.answer, props.question);
  const wrong = latest ? problem(latest) : null;

  const check = async (recording: Blob) => {
    setState("checking");
    try {
      props.onSaved(await saveRetry(props.chatId, props.position, await toWav(recording)));
      setFresh(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The recording can't be checked right now.");
    }
    setState("idle");
  };

  const start = async () => {
    pauseAll(); // or the microphone would record the playback
    setError(null);
    setFresh(false);
    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return stream.getTracks().forEach((t) => t.stop());
      const chunks: Blob[] = [];
      const next = new MediaRecorder(stream);
      next.ondataavailable = (e) => chunks.push(e.data);
      next.onstop = () => {
        clearTimeout(limit.current);
        stream.getTracks().forEach((t) => t.stop());
        if (!gone.current) void check(new Blob(chunks, { type: next.mimeType }));
      };
      next.start();
      recorder.current = next;
      limit.current = setTimeout(() => next.state === "recording" && next.stop(), MAX_SECONDS * 1000);
      setState("recording");
    } catch {
      setError("The microphone could not be used. Allow it in your browser and try again.");
      setState("idle");
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-dashed border-brand-300 bg-white p-3 text-[13px]">
      <p>
        <span className="font-semibold">Try question {props.position} again without filler words.</span>
        <span className="block text-ink-soft">{props.question}</span>
      </p>
      <p className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={state === "recording" ? () => recorder.current?.stop() : start}
          disabled={state === "starting" || state === "checking"}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {state === "recording" ? <LuSquare className="size-3" /> : <LuMic className="size-3" />}
          {state === "recording" ? "Stop" : props.past.length ? "Try again" : "Record"}
        </button>
        <span className="text-xs text-ink-faint">
          {state === "recording" && "Recording… press Stop when you finish."}
          {state === "checking" && "Listening to your answer…"}
          {state === "idle" && !fresh && `Last time: ${props.before}. Practice only, your score stays the same.`}
        </span>
      </p>
      <div role="status" className="space-y-1">
        {error && <p className="text-rose-700">{error}</p>}
        {fresh && latest && state === "idle" && !error && (
          <p className={wrong ? "font-semibold text-amber-800" : "font-semibold"}>
            {wrong ??
              (fillersIn(latest) === 0
                ? `No fillers this time, down from ${props.before}. Well done!`
                : `You used ${fillersIn(latest)} filler${fillersIn(latest) === 1 ? "" : "s"} this time (${props.before} before). Would you like to try one more time?`)}
          </p>
        )}
      </div>
      {props.past.length > 0 && (
        <div className="space-y-1.5 border-t border-line pt-2">
          <p className="text-xs font-semibold">
            Your practice: {props.past.length} {props.past.length === 1 ? "try" : "tries"}
          </p>
          <ul className="space-y-2">
            {[...props.past].reverse().map((a) => (
              <PastTry key={a.id} chatId={props.chatId} attempt={a} counts={!problem(a)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
