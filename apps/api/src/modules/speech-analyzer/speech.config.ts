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

    // How much one server will take on. The AI does Whisper on the CPU, so it is kept small.
    maxParallel: num("SPEECH_MAX_PARALLEL", 2), // analyses running at the same time; the rest wait as queued
    maxActivePerUser: num("SPEECH_MAX_ACTIVE_PER_USER", 1), // recordings of one learner waiting or being analysed
    maxPerDay: num("SPEECH_MAX_PER_DAY", 20), // new recordings of one learner in 24 hours

    // Scores from the speech assessment service (ASSESSMENT_URL), added to a report after it is saved.
    assessment: process.env.SPEECH_ASSESSMENT === "real",
    maxAssessmentsPerDay: num("SPEECH_MAX_ASSESSMENTS_PER_DAY", 5), // per learner; a failed one does not count

    // XP rule (see speech-xp.ts): per answer + a bonus for a full session, only when on topic.
    xpPerAnswer: num("SPEECH_XP_PER_ANSWER", 20),
    xpFullSession: num("SPEECH_XP_FULL_SESSION", 50),
    xpMinRelevance: num("SPEECH_XP_MIN_RELEVANCE", 40),
  };
}
