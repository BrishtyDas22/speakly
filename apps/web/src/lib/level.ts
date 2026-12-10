import type { Cefr, IeltsCriteria, SessionType, SkillKey } from "./types";

/**
 * Approximate IELTS → CEFR mapping from the PRD.
 * TODO: verify against the official ielts.org table. The A1 vs A2 rule is
 * not decided yet — below 3.0 is treated as A1 for now.
 */
export const CEFR_THRESHOLDS: { level: Cefr; min: number; meaning: string }[] = [
  { level: "A1", min: 0, meaning: "Absolute beginner" },
  { level: "A2", min: 3, meaning: "Basic" },
  { level: "B1", min: 4, meaning: "Intermediate" },
  { level: "B2", min: 5.5, meaning: "Upper Intermediate" },
  { level: "C1", min: 7, meaning: "Advanced" },
  { level: "C2", min: 8.5, meaning: "Near native" },
];

export function ieltsToCefr(band: number): Cefr {
  let result: Cefr = "A1";
  for (const t of CEFR_THRESHOLDS) if (band >= t.min) result = t.level;
  return result;
}

export function cefrMeaning(level: Cefr): string {
  return CEFR_THRESHOLDS.find((t) => t.level === level)?.meaning ?? "";
}

/**
 * IELTS band → TOEFL iBT Speaking on the 1–6 scale introduced in January 2026
 * (ETS score comparison table, Speaking column).
 */
export function ieltsToToefl(band: number): number {
  const table: [number, number][] = [
    [8, 6],
    [7.5, 5],
    [7, 4.5],
    [6.5, 4],
    [6, 3.5],
    [5.5, 3],
    [5, 2.5],
    [4.5, 2],
    [4, 1.5],
  ];
  for (const [b, t] of table) if (band >= b) return t;
  return 1;
}

/** TOEFL 1–6 → CEFR (ETS table). */
export function toeflToCefr(score: number): Cefr {
  if (score >= 6) return "C2";
  if (score >= 5) return "C1";
  if (score >= 4) return "B2";
  if (score >= 3) return "B1";
  if (score >= 2) return "A2";
  return "A1";
}

export const CEFR_ORDER: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const TOEFL_LABELS = {
  delivery: "Delivery",
  languageUse: "Language Use",
  topicDevelopment: "Topic Development",
} as const;

export const TOEFL_HINTS = {
  delivery: "Clear speech, pace and flow",
  languageUse: "Grammar and vocabulary",
  topicDevelopment: "Ideas that are relevant and connected",
} as const;

export const CEFR_ASPECTS = [
  { key: "range", label: "Range" },
  { key: "accuracy", label: "Accuracy" },
  { key: "fluency", label: "Fluency" },
  { key: "coherence", label: "Coherence" },
  { key: "phonology", label: "Phonology" },
] as const;

/** Short plain-English meaning of each CEFR level per aspect (own wording, based on CEFR Table 3). */
export const CEFR_ASPECT_TEXT: Record<(typeof CEFR_ASPECTS)[number]["key"], Record<Cefr, string>> = {
  range: {
    A1: "Knows single words and set phrases only.",
    A2: "Uses simple sentence patterns and learned phrases.",
    B1: "Has enough words for familiar topics, with some workarounds.",
    B2: "Can describe and give opinions on most general topics.",
    C1: "Chooses from a broad range of words and structures easily.",
    C2: "Says exactly what they mean with fine shades of meaning.",
  },
  accuracy: {
    A1: "Only a few memorised forms are correct.",
    A2: "Simple forms are often right, but basic mistakes are common.",
    B1: "Familiar patterns are mostly correct.",
    B2: "Good control; mistakes rarely cause misunderstanding.",
    C1: "High accuracy; errors are rare and hard to spot.",
    C2: "Consistent control, even with complex language.",
  },
  fluency: {
    A1: "Very short phrases with many pauses.",
    A2: "Short turns; pauses and restarts are obvious.",
    B1: "Keeps going, but pauses to plan and repair.",
    B2: "Steady pace with only a few long pauses.",
    C1: "Speaks fluently and almost without effort.",
    C2: "Natural, effortless flow at length.",
  },
  coherence: {
    A1: "Links words with “and” or “then”.",
    A2: "Joins simple ideas with “and”, “but”, “because”.",
    B1: "Connects ideas into a simple, clear sequence.",
    B2: "Uses a range of linking words to build clear answers.",
    C1: "Well-structured speech with controlled linking.",
    C2: "Fully organised, smooth and easy to follow.",
  },
  phonology: {
    A1: "Hard to understand without effort.",
    A2: "Understandable, with a strong accent and errors.",
    B1: "Generally clear; some sounds are often wrong.",
    B2: "Clear and natural; a few sounds slip.",
    C1: "Clear throughout with good stress and intonation.",
    C2: "Precise control of sounds, stress and tone.",
  },
};

/** How far the band is from the next CEFR level, 0–100. */
export function nextLevelProgress(band: number): { next: Cefr | null; pct: number; bandsToGo: number } {
  const idx = CEFR_THRESHOLDS.findIndex((t) => t.level === ieltsToCefr(band));
  const cur = CEFR_THRESHOLDS[idx];
  const nxt = CEFR_THRESHOLDS[idx + 1];
  if (!nxt) return { next: null, pct: 100, bandsToGo: 0 };
  const pct = Math.round(((band - cur.min) / (nxt.min - cur.min)) * 100);
  return { next: nxt.level, pct: Math.max(4, Math.min(100, pct)), bandsToGo: Math.max(0, nxt.min - band) };
}

export const roundBand = (x: number) => Math.max(0, Math.min(9, Math.round(x * 2) / 2));

export const SKILL_ORDER: SkillKey[] = [
  "tune",
  "fluency",
  "relevance",
  "pronunciation",
  "grammar",
  "vocabulary",
  "politeness",
  "confidence",
];

export const SKILL_LABELS: Record<SkillKey, string> = {
  tune: "Tune",
  fluency: "Fluency",
  relevance: "Relevance",
  pronunciation: "Pronunciation",
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  politeness: "Politeness",
  confidence: "Confidence",
};

export const SKILL_HINTS: Partial<Record<SkillKey, string>> = { tune: "Intonation" };

export const CRITERIA_LABELS: Record<keyof IeltsCriteria, string> = {
  fluency: "Fluency & Coherence",
  lexical: "Lexical Resource",
  grammar: "Grammatical Range & Accuracy",
  pronunciation: "Pronunciation",
};

export const CRITERIA_ORDER: (keyof IeltsCriteria)[] = ["fluency", "lexical", "grammar", "pronunciation"];

export const SESSION_LABELS: Record<SessionType, string> = {
  speech: "Speech Analyzer",
  roleplay: "Role Play",
  course: "Course",
};

export function formatDuration(sec: number): string {
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function formatDate(iso: string, withTime = false): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
