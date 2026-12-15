import { join } from "node:path";

const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
};

/** All Speech Analyzer settings. Read when needed (not at import time), so tests can change process.env. */
export function speechConfig() {
  return {
    aiUrl: (process.env.AI_SERVICE_URL ?? "http://localhost:8000").replace(/\/$/, ""),
    // Whisper plus the checks can take a while for a long recording.
    aiTimeoutMs: num("SPEECH_AI_TIMEOUT_MS", 5 * 60 * 1000),

    // Length of one recording (all questions of a topic are answered in one go).
    minSeconds: num("SPEECH_MIN_SECONDS", 30),
    maxSeconds: num("SPEECH_MAX_SECONDS", 10 * 60),
    maxBytes: num("SPEECH_MAX_MB", 50) * 1024 * 1024,

    // Not the same folder as Role Play, even when AUDIO_STORAGE_DIR is set for it.
    audioDir: process.env.SPEECH_AUDIO_DIR ?? join(process.cwd(), "storage", "speech-audio"),

    // What a finished session earns. TODO(xp): the real rule is decided in the XP step.
    xp: num("SPEECH_SESSION_XP", 100),
  };
}
