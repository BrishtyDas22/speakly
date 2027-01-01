/*
 * The one scoring scale of Speakly. Every spoken result is a score out of 100, and CEFR, IELTS and TOEFL are read
 * from that score with one table. The cut-offs and weights are our own estimate and are not yet checked against
 * teachers' marks. The first assessment uses the same cut-offs (apps/api/src/modules/first-assessment/scoring.ts).
 */
import { CEFR_WORDS } from "./cefr-words";
import type { GrammarCheck } from "./grammar-check";
import type { Cefr, FluencyMeasures, Report } from "./types";
import type { VocabularyCheck } from "./vocabulary-check";

const SCALE: { min: number; cefr: Cefr; ielts: string; toefl: string }[] = [
  { min: 90, cefr: "C2", ielts: "8.5–9", toefl: "6" },
  { min: 75, cefr: "C1", ielts: "7–8", toefl: "5–5.5" },
  { min: 60, cefr: "B2", ielts: "5.5–6.5", toefl: "4–4.5" },
  { min: 45, cefr: "B1", ielts: "4–5", toefl: "3–3.5" },
  { min: 30, cefr: "A2", ielts: "3–3.5", toefl: "2–2.5" },
  { min: 0, cefr: "A1", ielts: "3 or below", toefl: "1–1.5" },
];

export const scaleOfLevel = (level: Cefr) => SCALE.find((s) => s.cefr === level)!;
export const scaleOf = (score: number) => SCALE.find((s) => score >= s.min) ?? SCALE[SCALE.length - 1];

/** Fewer words than this say too little about a level. */
export const MIN_WORDS = 50;

export interface Scored {
  score: number;
  /** What the score is made of, in plain words. */
  why: string[];
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const wordsOf = (text: string) => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
/** 100 with no mistake, less `points` for each mistake per 100 words. */
const accuracy = (mistakes: number, words: number, points: number) => clamp(100 - (points * mistakes * 100) / words);
/** The Role Play rule (apps/api/src/modules/roleplay/grammar-score.ts). */
const GRAMMAR_POINTS = 10;
/** A weak or inexact word weighs less than a grammar mistake. */
const WORD_POINTS = 5;

const JOINED = /\b(because|which|who|whose|if|when|while|although|though|since|unless|whereas|whenever|so that)\b/i;

export function grammarScore({ text, wordCount, sentences }: GrammarCheck): Scored | null {
  if (wordCount < MIN_WORDS) return null;
  const mistakes = sentences.reduce((n, s) => n + s.mistakes.length, 0);
  const all = text.split(/[.!?]+/).filter((s) => s.trim());
  const joined = all.filter((s) => JOINED.test(s)).length;
  const right = accuracy(mistakes, wordCount, GRAMMAR_POINTS);
  // Full marks for variety when half of the sentences join ideas.
  const variety = clamp((joined / Math.max(1, all.length)) * 200);
  return {
    score: Math.round(right * 0.7 + variety * 0.3),
    why: [
      `Accuracy ${Math.round(right)}: ${mistakes} grammar ${mistakes === 1 ? "mistake" : "mistakes"} in ${wordCount} words.`,
      `Variety ${Math.round(variety)}: ${joined} of ${all.length} sentences join ideas with words like “because” or “which”.`,
    ],
  };
}

let levels: Map<string, string> | null = null;

/** The CEFR level of a word, also for its common endings. Undefined for names and words not in the list. */
export function wordLevel(word: string): string | undefined {
  levels ??= new Map(Object.entries(CEFR_WORDS).flatMap(([level, list]) => list.split(" ").map((w) => [w, level])));
  const forms = [
    word,
    word.replace(/ies$/, "y"),
    word.replace(/ied$/, "y"),
    word.replace(/s$/, ""),
    word.replace(/es$/, ""),
    word.replace(/d$/, ""),
    word.replace(/ed$/, ""),
    word.replace(/ing$/, ""),
    word.replace(/ing$/, "e"),
    word.replace(/(.)\1(ed|ing)$/, "$1"),
    word.replace(/ly$/, ""),
  ];
  for (const form of forms) {
    const level = levels.get(form);
    if (level) return level;
  }
}

const ADVANCED = new Set(["B2", "C1", "C2"]);
/** This share of advanced words, among the different words used, is full marks for word level. */
const FULL_SHARE = 0.15;

export function vocabularyScore({ text, wordCount, items, aiChecked }: VocabularyCheck): Scored | null {
  // Without the AI model nobody looked for wrong words, so there is nothing fair to score.
  if (!aiChecked || wordCount < MIN_WORDS) return null;
  const known = [...new Set(wordsOf(text))].map(wordLevel).filter((l) => l !== undefined);
  if (known.length === 0) return null;
  const advanced = known.filter((l) => ADVANCED.has(l)).length;
  const right = accuracy(items.length, wordCount, WORD_POINTS);
  const level = clamp((advanced / known.length / FULL_SHARE) * 100);
  return {
    score: Math.round(right * 0.6 + level * 0.4),
    why: [
      `Right words ${Math.round(right)}: ${items.length} wrong or weak ${items.length === 1 ? "word" : "words"} in ${wordCount} words.`,
      `Word level ${Math.round(level)}: ${advanced} of ${known.length} different words are B2 or higher.`,
    ],
  };
}

export function fluencyScore(fluency: FluencyMeasures, words: number, seconds: number): Scored | null {
  if (words < MIN_WORDS || seconds <= 0) return null;
  const minutes = seconds / 60;
  const { wpm } = fluency;
  // Only long pauses: a short stop at the end of a sentence is normal speech.
  const pauses = Math.round(((fluency.pauses?.long_total ?? 0) / minutes) * 10) / 10;
  const fillers = Math.round(((fluency.fillers?.total ?? 0) / minutes) * 10) / 10;
  // 110 to 160 words a minute is full marks for speed.
  const speed = wpm < 110 ? clamp(100 - (110 - wpm) * 1.4) : wpm > 160 ? clamp(100 - (wpm - 160) * 1.2) : 100;
  const pausing = clamp(100 - pauses * 8);
  const filling = clamp(100 - fillers * 10);
  return {
    score: Math.round(speed * 0.4 + pausing * 0.35 + filling * 0.25),
    why: [
      `Speed ${Math.round(speed)}: ${Math.round(wpm)} words a minute (110 to 160 is full marks).`,
      `Pauses ${Math.round(pausing)}: ${pauses} long pauses a minute.`,
      `Fillers ${Math.round(filling)}: ${fillers} “um” or “uh” a minute.`,
    ],
  };
}

export const SPEECH_SKILLS = ["fluency", "grammar", "vocabulary", "pronunciation"] as const;
export type SpeechSkill = (typeof SPEECH_SKILLS)[number];

/** The score of one Speech Analyzer report, and which skill it is about. */
export function reportScore(report: Report): (Scored & { skill: SpeechSkill }) | null {
  if (report.grammar) {
    const scored = grammarScore(report.grammar);
    return scored && { ...scored, skill: "grammar" };
  }
  if (report.vocabulary) {
    const scored = vocabularyScore(report.vocabulary);
    return scored && { ...scored, skill: "vocabulary" };
  }
  if (report.pronunciation) {
    const { score } = report.pronunciation as { score?: number };
    return typeof score === "number"
      ? {
          skill: "pronunciation",
          score: Math.round(score),
          why: [`${Math.round(score)}% of the sounds matched the expected pronunciation.`],
        }
      : null;
  }
  if (report.fluency) {
    const scored = fluencyScore(report.fluency, report.timedWords?.length ?? 0, report.durationSec);
    return scored && { ...scored, skill: "fluency" };
  }
  return null;
}

/** What the learner has been scored on outside the saved reports (GET /speech/reports/other-feedback). */
export interface OtherFeedback {
  /** The first assessment's score. */
  assessment: number | null;
  roleplay: { date: string; overall: number | null; grammar: number | null; pronunciation: number | null }[];
}

interface Feedback {
  date: string;
  level: Cefr | null;
  skills: Partial<Record<SpeechSkill, number>>;
}

/**
 * The latest score of each skill, and the level of the latest feedback of any kind: a report, a course topic or a
 * Role Play, and with none of those the first assessment. The admin's "Current level" follows the same rule.
 * `overall` needs all four skills.
 */
export function speechScores(reports: Report[], other: OtherFeedback | null = null) {
  const feedback: Feedback[] = [
    ...reports.map((report) => {
      const scored = reportScore(report);
      return {
        date: report.date,
        // The saved level first, which is what the admin reads.
        level: report.level ?? (scored ? scaleOf(scored.score).cefr : null),
        skills: scored ? { [scored.skill]: scored.score } : {},
      };
    }),
    ...(other?.roleplay ?? []).map((r) => ({
      date: r.date,
      level: r.overall === null ? null : scaleOf(r.overall).cefr,
      skills: {
        ...(r.grammar !== null && { grammar: Math.round(r.grammar) }),
        ...(r.pronunciation !== null && { pronunciation: Math.round(r.pronunciation) }),
      },
    })),
  ].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const latest: Partial<Record<SpeechSkill, number>> = {};
  const assessment = other?.assessment ?? null;
  let level: Cefr | null = assessment === null ? null : scaleOf(assessment).cefr;
  for (const f of feedback) {
    Object.assign(latest, f.skills);
    level = f.level ?? level;
  }
  const all = SPEECH_SKILLS.map((s) => latest[s]).filter((s) => s !== undefined);
  const overall = all.length === SPEECH_SKILLS.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
  return { latest, level, overall };
}
