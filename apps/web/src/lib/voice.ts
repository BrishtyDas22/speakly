/**
 * Role Play voice: the AI speaks its question (browser text-to-speech), the page waits 2 seconds, plays a beep,
 * and the recording starts right after the beep. Everything here is browser-only and safe to import on the server
 * (nothing runs until a function is called).
 */

import { pauseAll } from "./playback";

/** Silence between the end of the spoken question and the beep. */
export const VOICE_WAIT_MS = 2000;

const BEEP_HZ = 880;
const BEEP_MS = 220;

export const ttsSupported = (): boolean =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

/** Splits text into sentences. Chrome stops a long utterance after about 15 seconds, so each sentence is spoken alone. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  return clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map((s) => s.trim()) ?? [clean];
}

/** Rough speaking time of a text, used as a safety timeout in case the browser never reports the end. */
export const estimateSpeakMs = (text: string): number => 3000 + text.split(/\s+/).filter(Boolean).length * 600;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|online/i.test(v.name) ? 4 : 0) +
    (/google/i.test(v.name) ? 3 : 0) +
    (/^en-(us|gb)$/i.test(v.lang) ? 2 : 0);
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

let runId = 0;
/** Starts a new voice run; every older run is no longer current and stops at its next step. */
export const newVoiceRun = (): number => ++runId;
export const isCurrentVoiceRun = (id: number): boolean => id === runId;

let currentFinish: (() => void) | null = null;

/** Stops whatever is being spoken; the pending `speakText` promise resolves. */
export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  currentFinish?.();
}

/** Speaks `text` and resolves when it has been spoken (or stopped, or failed). Never rejects. */
export function speakText(text: string): Promise<void> {
  if (!ttsSupported()) return Promise.resolve();
  stopSpeaking();
  pauseAll(); // a recording must not play over the question
  const sentences = splitSentences(text);
  if (sentences.length === 0) return Promise.resolve();
  const synth = window.speechSynthesis;
  const voice = pickVoice();

  return new Promise<void>((resolve) => {
    let done = false;
    let stopped = false;
    const finish = () => {
      if (done) return;
      done = true;
      stopped = true;
      clearTimeout(watchdog);
      if (currentFinish === finish) currentFinish = null;
      resolve();
    };
    currentFinish = finish;
    const watchdog = setTimeout(
      () => {
        synth.cancel();
        finish();
      },
      estimateSpeakMs(text) + 4000,
    );

    const speakAt = (i: number) => {
      if (stopped) return;
      if (i >= sentences.length) return finish();
      const u = new SpeechSynthesisUtterance(sentences[i]);
      u.lang = voice?.lang ?? "en-US";
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.onend = () => speakAt(i + 1);
      u.onerror = () => finish();
      synth.speak(u);
    };
    speakAt(0);
  });
}

let audioCtx: AudioContext | null = null;
const getCtx = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  try {
    audioCtx ??= new AudioContext();
    return audioCtx;
  } catch {
    return null;
  }
};

/** A short beep. Resolves when it has finished playing, so the recording can start right after it. */
export async function playBeep(): Promise<void> {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") await ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    osc.type = "sine";
    osc.frequency.value = BEEP_HZ;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.setValueAtTime(0.35, t + BEEP_MS / 1000 - 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + BEEP_MS / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + BEEP_MS / 1000);
    await new Promise<void>((r) => {
      osc.onended = () => r();
      setTimeout(r, BEEP_MS + 150);
    });
  } catch {
    /* no beep: the recording still starts */
  }
}

/**
 * Call from a click handler (a user gesture): unlocks audio and speech for the page and asks for the microphone once,
 * so the recording can start right after the beep without a permission pop-up in between.
 */
export async function primeVoice(): Promise<void> {
  if (typeof window === "undefined") return;
  const ctx = getCtx();
  if (ctx?.state === "suspended") await ctx.resume().catch(() => {});
  if (ttsSupported()) {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }
  if (navigator.mediaDevices?.getUserMedia) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      /* denied: the recorder shows its own help */
    }
  }
}
