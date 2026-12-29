import { join } from "node:path";

const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
};

/** "grammar=0.4,relevance=0.4,politeness=0.2" -> { grammar: 0.4, ... }. Bad parts are ignored. */
export function parseWeights(raw: string): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const part of raw.split(",")) {
    const [key, value] = part.split("=").map((s) => s.trim());
    const n = Number(value);
    if (key && Number.isFinite(n) && n >= 0) weights[key] = n;
  }
  return weights;
}

/** All Role Play settings. Read when needed (not at import time), so tests can change process.env. */
export function roleplayConfig() {
  const production = process.env.NODE_ENV === "production";
  return {
    // The agreed session shape: 5 main questions = 2 warm-up, 2 explanation, 1 ending.
    totalTurns: 5,
    warmUpTurns: 2,
    // After the 5 required questions the learner may continue; the system ends the chat after this many bonus questions.
    maxExtraTurns: num("MAX_EXTRA_TURNS", 20),
    maxNudges: num("MAX_NUDGES_PER_QUESTION", 2),
    minExplainSeconds: num("MIN_EXPLAIN_SECONDS", 25),
    // Saying this many words also meets the speaking-time rule (a fast speaker is not nudged for being quick).
    minExplainWords: num("MIN_EXPLAIN_WORDS", 55),

    engineUrl: (process.env.ENGINE_URL ?? "http://localhost:8000").replace(/\/$/, ""),
    engineServiceKey: process.env.ENGINE_SERVICE_KEY ?? "",
    engineTimeoutMs: num("ENGINE_TIMEOUT_MS", 15000),

    // "engine": the live chat transcribes each answer with our own model instead of trusting the browser's text.
    liveStt: process.env.ROLEPLAY_LIVE_STT === "engine",
    liveSttTimeoutMs: num("ROLEPLAY_LIVE_STT_TIMEOUT_MS", 20000),

    // Limits per learner. Looser outside production so testing is not blocked.
    sessionsPerDay: num("SESSIONS_PER_DAY", production ? 10 : 200),
    answersPerMinute: num("ANSWERS_PER_MINUTE", 30),

    audioDir: process.env.AUDIO_STORAGE_DIR ?? join(process.cwd(), "storage", "roleplay-audio"),
    audioMaxBytes: 5 * 1024 * 1024,
    audioMaxSeconds: num("AUDIO_MAX_SECONDS", 90),
    ffmpegPath: process.env.FFMPEG_PATH ?? "ffmpeg",
    ffprobePath: process.env.FFPROBE_PATH ?? "ffprobe",

    // "context": the report also judges politeness turn by turn, using who is listening and what was said before.
    politenessContext: process.env.ROLEPLAY_POLITENESS === "context",

    // "mock" gives fake scores so the whole flow works without the assessment model. "http" calls the real one.
    assessmentMode: (process.env.ASSESSMENT_MODE ?? "mock") as "mock" | "http",
    assessmentUrl: (process.env.ASSESSMENT_URL ?? "http://127.0.0.1:8770").replace(/\/$/, ""),
    assessmentTimeoutMs: num("ASSESSMENT_TIMEOUT_MS", 600000),
    mockAssessmentDelayMs: num("MOCK_ASSESSMENT_DELAY_MS", 1500),

    reportWeights: parseWeights(process.env.REPORT_WEIGHTS ?? "grammar=0.4,relevance=0.4,politeness=0.2"),
  };
}
