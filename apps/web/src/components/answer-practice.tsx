"use client";

import { useEffect, useRef, useState } from "react";
import { LuMic, LuSquare } from "react-icons/lu";
import type { FluencyMeasures } from "@/lib/types";
import { diffWords } from "@/lib/word-diff";

const MAX_MS = 90_000;

interface Attempt {
  text: string;
  audio: string;
  /** Share of the better answer's words that were said, 0-100. */
  matched: number;
  fluency: FluencyMeasures | null;
}

async function check(better: string, audio: Blob): Promise<Omit<Attempt, "audio">> {
  const form = new FormData();
  form.append("audio", audio, "practice.webm");
  const res = await fetch("/api/speech/analyze", { method: "POST", body: form, credentials: "same-origin" });
  const data = (await res.json()) as {
    transcript?: { text?: string };
    fluency?: FluencyMeasures;
    error?: { message?: string };
  };
  const text = data.transcript?.text?.trim();
  if (!res.ok || !text) throw new Error(data.error?.message ?? "We could not hear you. Please try again.");
  const words = diffWords(better, text).said;
  const said = words.filter((w) => !w.changed).length;
  return { text, matched: Math.round((said / Math.max(1, words.length)) * 100), fluency: data.fluency ?? null };
}

/** Say the better answer and see how it went. Nothing is saved and the report's scores do not change. */
export function AnswerPractice({ better }: { better: string }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const [state, setState] = useState<"idle" | "recording" | "checking">("idle");
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Leaving the page releases the microphone and drops the recording.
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
    setAttempt(null);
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
      const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
      check(better, blob)
        .then((result) => setAttempt({ ...result, audio: URL.createObjectURL(blob) }))
        .catch((e: unknown) => setError(e instanceof Error ? e.message : "Please try again."))
        .finally(() => setState("idle"));
    };
    recorder.current = r;
    r.start();
    setState("recording");
  };

  const fluency = attempt?.fluency;

  return (
    <div className="mt-3 border-t border-brand-200 pt-3">
      <button
        type="button"
        onClick={() => (state === "recording" ? stop() : void start())}
        disabled={state === "checking"}
        className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {state === "recording" ? <LuSquare className="size-3.5" /> : <LuMic className="size-3.5" />}
        {state === "recording" ? "Stop" : state === "checking" ? "Checking…" : attempt ? "Practise again" : "Practise"}
      </button>
      {state === "recording" && <span className="ml-3 text-xs text-ink-soft">Say the better answer now.</span>}
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      {attempt && (
        <div aria-live="polite" className="mt-3 space-y-2 rounded-lg bg-white p-3 text-[13px]">
          <p className="font-semibold">You said {attempt.matched}% of the words in the better answer.</p>
          {fluency && (
            <p className="text-ink-soft">
              Fillers: {fluency.fillers.total} · Long pauses: {fluency.pauses.long_total} · Repeats:{" "}
              {fluency.repetitions.total}
            </p>
          )}
          <p className="text-ink">{attempt.text}</p>
          <audio controls src={attempt.audio} className="h-9 w-full" />
          <p className="text-xs text-ink-faint">Practice only. Your score stays the same.</p>
        </div>
      )}
    </div>
  );
}
