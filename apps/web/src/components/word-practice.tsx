"use client";

import { useEffect, useRef, useState } from "react";
import { LuMic, LuSquare } from "react-icons/lu";

/** A single word needs only a few seconds; the recording stops by itself. */
const MAX_MS = 5000;

/** Every part must be right (a word such as "e-mail" comes back as two). Null: nothing to judge. */
export function isCorrect(words: { ok: boolean }[]): boolean | null {
  return words.length === 0 ? null : words.every((w) => w.ok);
}

async function check(word: string, audio: Blob): Promise<boolean> {
  const form = new FormData();
  form.append("audio", audio, "practice.webm");
  form.append("text", word);
  const res = await fetch("/api/speech/pronunciation", { method: "POST", body: form, credentials: "same-origin" });
  const data = (await res.json()) as { words?: { ok: boolean }[]; error?: { message?: string } };
  const result = res.ok ? isCorrect(data.words ?? []) : null;
  if (result === null) throw new Error(data.error?.message ?? "We could not check it. Please try again.");
  return result;
}

/** Say one word again and see if it is right. Nothing is saved and the report does not change. */
export function WordPractice({ word }: { word: string }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const [state, setState] = useState<"idle" | "recording" | "checking">("idle");
  const [result, setResult] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Leaving the word releases the microphone and drops the recording.
  useEffect(
    () => () => {
      const r = recorder.current;
      if (!r) return;
      r.onstop = null;
      r.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    setResult(null);
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Please allow the microphone to practise.");
      return;
    }
    const r = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const timer = setTimeout(stop, MAX_MS);
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      setState("checking");
      check(word, new Blob(chunks, { type: r.mimeType || "audio/webm" }))
        .then(setResult)
        .catch((e: unknown) => setError(e instanceof Error ? e.message : "Please try again."))
        .finally(() => setState("idle"));
    };
    recorder.current = r;
    r.start();
    setState("recording");
  };

  return (
    <div className="mt-3 border-t border-line pt-3">
      <button
        type="button"
        onClick={() => (state === "recording" ? stop() : void start())}
        disabled={state === "checking"}
        className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {state === "recording" ? <LuSquare className="size-3.5" /> : <LuMic className="size-3.5" />}
        {state === "recording"
          ? "Stop"
          : state === "checking"
            ? "Checking…"
            : result === null
              ? "Practise it"
              : "Try again"}
      </button>
      {state === "recording" && <span className="ml-3 text-xs text-ink-soft">Say “{word}” now.</span>}
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      {result !== null && (
        <p
          aria-live="polite"
          className={`mt-3 rounded-lg px-3 py-2 text-[13px] font-semibold ${result ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}
        >
          {result
            ? "Correct! Well done."
            : "You did not pronounce it correctly yet. Listen to it and try again if you like."}
        </p>
      )}
    </div>
  );
}
