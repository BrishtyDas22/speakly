"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuMic, LuMicOff, LuRotateCcw, LuSquare, LuTriangleAlert, LuX } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/level";
import type { Recording } from "@/lib/types";
import { AudioPlayer } from "./audio-player";
import { Button, Spinner } from "./ui/primitives";

export type RecorderStatus = "idle" | "requesting" | "recording" | "denied" | "unsupported";

const MIN_SECONDS = 2;

export type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
};

/** Browser speech-to-text (Chrome/Edge). Returns null when unsupported. */
export function createSpeechRecognition(): SpeechRec | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/**
 * Core recording hook: mic permission, MediaRecorder, live analyser for the
 * waveform, timer, too-short check. `onComplete` fires with the finished clip.
 * With `transcribe`, the browser speech-to-text is attached to the clip.
 */
export function useRecorder(onComplete: (r: Recording) => void, options: { transcribe?: boolean } = {}) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [tooShort, setTooShort] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelled = useRef(false);
  const speech = useRef<SpeechRec | null>(null);
  const speechText = useRef("");
  const transcribe = options.transcribe ?? false;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cleanup = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    ctx.current?.close().catch(() => {});
    ctx.current = null;
    setAnalyser(null);
  }, []);

  useEffect(
    () => () => {
      cancelled.current = true;
      if (rec.current?.state === "recording") rec.current.stop();
      cleanup();
    },
    [cleanup],
  );

  const start = useCallback(async () => {
    setTooShort(false);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("unsupported");
      return;
    }
    setStatus("requesting");
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStatus("denied");
      return;
    }
    stream.current = s;
    try {
      const ac = new AudioContext();
      const src = ac.createMediaStreamSource(s);
      const an = ac.createAnalyser();
      an.fftSize = 128;
      src.connect(an);
      ctx.current = ac;
      setAnalyser(an);
    } catch {
      /* waveform falls back to animation */
    }
    const mr = new MediaRecorder(s);
    chunks.current = [];
    cancelled.current = false;
    mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    mr.onstop = () => {
      const dur = (Date.now() - startedAt.current) / 1000;
      cleanup();
      setStatus("idle");
      const sr = speech.current;
      speech.current = null;
      sr?.stop();
      if (cancelled.current) return;
      if (dur < MIN_SECONDS) {
        setTooShort(true);
        return;
      }
      const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
      const url = URL.createObjectURL(blob);
      if (!transcribe) {
        // Unchanged behaviour for callers that do not ask for a transcript (Speech Analyzer).
        onCompleteRef.current({ url, durationSec: dur });
        return;
      }
      // Give the speech recogniser a moment to deliver its last words after stop().
      setTimeout(() => onCompleteRef.current({ url, durationSec: dur, transcript: speechText.current.trim() }), 800);
    };
    rec.current = mr;
    speechText.current = "";
    if (transcribe) {
      const sr = createSpeechRecognition();
      if (sr) {
        sr.lang = "en-US";
        sr.continuous = true;
        sr.interimResults = true;
        let finals = "";
        sr.onresult = (e) => {
          let interim = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) finals += `${e.results[i][0].transcript} `;
            else interim += e.results[i][0].transcript;
          }
          speechText.current = `${finals}${interim}`;
        };
        sr.onend = () => {};
        sr.onerror = () => {};
        try {
          sr.start();
          speech.current = sr;
        } catch {
          /* typed answers still work */
        }
      }
    }
    mr.start();
    startedAt.current = Date.now();
    setElapsed(0);
    setStatus("recording");
    timer.current = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 100);
  }, [cleanup, transcribe]);

  const stop = useCallback(() => {
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  const cancel = useCallback(() => {
    cancelled.current = true;
    speech.current?.stop();
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  /** Mock fallback when the mic is unavailable: fake a recording without audio. */
  const simulate = useCallback(() => {
    setTooShort(false);
    setStatus("idle");
    onCompleteRef.current({ url: null, durationSec: 18 + Math.round(Math.random() * 30) });
  }, []);

  return {
    status,
    elapsed,
    tooShort,
    analyser,
    start,
    stop,
    cancel,
    simulate,
    dismissTooShort: () => setTooShort(false),
  };
}

/** Live waveform drawn from the analyser (or a gentle animation as fallback). */
export function Waveform({
  analyser,
  className,
  color = "#e11d48",
}: {
  analyser: AnalyserNode | null;
  className?: string;
  color?: string;
}) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;
    let raf = 0;
    const data = new Uint8Array(analyser ? analyser.frequencyBinCount : 64);
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== w * dpr) {
        c.width = w * dpr;
        c.height = h * dpr;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      if (analyser) analyser.getByteFrequencyData(data);
      const bars = Math.floor(w / 5);
      g.fillStyle = color;
      for (let i = 0; i < bars; i++) {
        let v: number;
        if (analyser) {
          const idx = Math.floor((Math.abs(i - bars / 2) / (bars / 2)) * (data.length * 0.7));
          v = data[idx] / 255;
        } else {
          v = 0.25 + 0.35 * Math.abs(Math.sin(t / 220 + i * 0.5)) * Math.abs(Math.cos(t / 530 + i * 0.13));
        }
        const bh = Math.max(3, v * h);
        const x = i * 5;
        const y = (h - bh) / 2;
        g.beginPath();
        g.roundRect(x, y, 3, bh, 1.5);
        g.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyser, color]);
  return <canvas ref={canvas} className={cn("h-8 w-full", className)} aria-hidden />;
}

export function RecDot() {
  return (
    <span className="relative flex size-2.5">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-70" />
      <span className="relative inline-flex size-2.5 rounded-full bg-rose-500" />
    </span>
  );
}

export function MicHelp({ status, onSimulate }: { status: "denied" | "unsupported"; onSimulate?: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-rose-50 p-4 text-sm ring-1 ring-rose-100 sm:flex-row sm:items-start">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-rose-500">
        <LuMicOff className="size-5" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-rose-800">
          {status === "denied" ? "Microphone access is blocked" : "Recording isn't supported here"}
        </p>
        <p className="mt-0.5 text-rose-700/90">
          {status === "denied"
            ? "Click the lock icon next to the address bar → Site settings → Microphone → Allow, then reload the page."
            : "Use a recent Chrome, Edge, Firefox or Safari over HTTPS (or localhost)."}
        </p>
      </div>
      {onSimulate && (
        <Button size="sm" variant="secondary" onClick={onSimulate} className="self-start">
          Use demo recording
        </Button>
      )}
    </div>
  );
}

/**
 * MicRecorder (question-card variant): mic button → recording (red dot,
 * timer, waveform) → playback + Re-record.
 */
export function MicRecorder({ value, onChange }: { value: Recording | null; onChange: (r: Recording | null) => void }) {
  const r = useRecorder((rec) => onChange(rec));

  if (r.status === "denied" || r.status === "unsupported") {
    return <MicHelp status={r.status} onSimulate={r.simulate} />;
  }

  if (r.status === "recording") {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-rose-50/70 p-2 pr-4 ring-1 ring-rose-100">
        <button
          onClick={r.stop}
          className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white"
          aria-label="Stop recording"
        >
          <span className="animate-pulse-ring absolute inset-0 rounded-full bg-rose-400" />
          <LuSquare className="relative size-4 fill-current" />
        </button>
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-600">
          <RecDot />
          <span className="tabular-nums">{formatClock(r.elapsed)}</span>
        </div>
        <Waveform analyser={r.analyser} className="min-w-0 flex-1" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {value ? (
        <div className="flex flex-wrap items-center gap-2">
          <AudioPlayer url={value.url} durationSec={value.durationSec} />
          <Button variant="ghost" size="sm" onClick={r.start} loading={r.status === "requesting"}>
            {r.status !== "requesting" && <LuRotateCcw className="size-3.5" />} Re-record
          </Button>
        </div>
      ) : (
        <button
          onClick={r.start}
          disabled={r.status === "requesting"}
          className="group flex items-center gap-3 rounded-full py-1 pr-5 pl-1 text-left transition hover:bg-brand-50"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-soft transition group-hover:scale-105">
            {r.status === "requesting" ? <Spinner className="size-5" /> : <LuMic className="size-5" />}
          </span>
          <span className="text-sm font-semibold text-ink-soft group-hover:text-brand-700">
            {r.status === "requesting" ? "Waiting for microphone permission…" : "Tap to record your answer"}
          </span>
        </button>
      )}
      {r.tooShort && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
          <LuTriangleAlert className="size-4" /> Please say a bit more — answers need at least {MIN_SECONDS} seconds.
          <button onClick={r.dismissTooShort} aria-label="Dismiss" className="text-amber-500 hover:text-amber-700">
            <LuX className="size-3.5" />
          </button>
        </p>
      )}
    </div>
  );
}
