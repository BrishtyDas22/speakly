// First assessment: four short spoken answers become a rough English level (A1 to C2) and three area scores.
// Ported from the BS23 Speaks project with the same numbers. The bands are a first guess, not a tested standard.
import { COMMON_WORDS } from "./words";

export const QUESTIONS = [
  "Tell us about yourself: your name, where you are from, and what you do at work.",
  "Describe a normal working day, from the moment you wake up.",
  "Talk about a problem you had at work and how you solved it.",
  "What do you think will change in your job in the next five years, and why?",
] as const;

export const ASSESS_SECONDS = 40;

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

/** One analysed answer, as saved. The audio is never saved. */
export interface Answer {
  text: string;
  words: number;
  /** Length of the recording, seconds */
  duration: number;
  /** From the first word to the last, seconds */
  speakingSeconds: number;
  wpm: number;
  pauses: number;
  fillers: number;
  /** Number of grammar changes the checker made */
  mistakes: number;
  corrections: { said: string; better: string }[];
}

export interface Summary {
  level: Cefr;
  score: number;
  fluency: number;
  grammar: number;
  vocabulary: number;
  vocabularyCefr: Cefr;
  wpm: number;
  pausesPerMinute: number;
  fillersPerMinute: number;
  words: number;
  seconds: number;
  /** False when there was too little speech for the level to mean much */
  sure: boolean;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const CEFR_POINTS: Record<Cefr, number> = { A1: 15, A2: 38, B1: 58, B2: 76, C1: 90, C2: 96 };

/** Speed: 110 to 160 words a minute is full marks. */
export function speedScore(wpm: number): number {
  if (wpm >= 110 && wpm <= 160) return 100;
  return wpm < 110 ? clamp(100 - (110 - wpm) * 1.4) : clamp(100 - (wpm - 160) * 1.2);
}

export const fluencyOf = (wpm: number, pausesPerMinute: number, fillersPerMinute: number) =>
  Math.round(
    speedScore(wpm) * 0.4 + clamp(100 - pausesPerMinute * 8) * 0.35 + clamp(100 - fillersPerMinute * 10) * 0.25,
  );

/** Grammar mistakes for every 100 words: none is 100, 12 or more is 0. */
export const grammarOf = (mistakes: number, words: number) =>
  words < 1 ? 0 : Math.round(clamp(100 - (mistakes / words) * 100 * (100 / 12)));

// The cut-offs of the one Speakly scale (apps/web/src/lib/scoring.ts).
export const levelOf = (score: number): Cefr =>
  score < 30 ? "A1" : score < 45 ? "A2" : score < 60 ? "B1" : score < 75 ? "B2" : score < 90 ? "C1" : "C2";

const RANK = new Map(COMMON_WORDS.map((w, i) => [w, i + 1]));
const HESITATIONS = new Set(["um", "uh", "er", "erm", "ah", "hmm", "mm", "uhm", "umm"]);

/**
 * A rough vocabulary level from how many different words are beyond the 1,000 and 3,000 most common ones.
 * Words missing from the list (names, mis-heard words) are left out, so mistakes are not counted as rare words.
 */
export function vocabularyLevel(text: string): Cefr {
  const known = text
    .toLowerCase()
    .replace(/[^a-z'\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !HESITATIONS.has(w) && RANK.has(w));
  if (!known.length) return "A1";
  const types = [...new Set(known)];
  const share = (limit: number) => types.filter((w) => RANK.get(w)! > limit).length / types.length;
  const variety = known.length >= 60 ? 0.1 : 0;
  const rootTtr = types.length / Math.sqrt(known.length);
  const score = Math.round(
    100 *
      ((0.5 + (0.1 - variety) / 2) * clamp(share(3000) / 0.25, 0, 1) +
        (0.4 + (0.1 - variety) / 2) * clamp(share(1000) / 0.7, 0, 1) +
        variety * clamp((rootTtr - 2) / 2, 0, 1)),
  );
  return score < 15 ? "A1" : score < 30 ? "A2" : score < 45 ? "B1" : score < 60 ? "B2" : score < 80 ? "C1" : "C2";
}

export function summarise(answers: Answer[]): Summary {
  const sum = (pick: (a: Answer) => number) => answers.reduce((n, a) => n + pick(a), 0);
  const words = sum((a) => a.words);
  const seconds = sum((a) => a.duration);
  const speaking = sum((a) => a.speakingSeconds);
  const minutes = Math.max(seconds / 60, 1 / 60);
  const wpm = speaking > 0 ? Math.round((words / speaking) * 60) : 0;
  const pausesPerMinute = Math.round((sum((a) => a.pauses) / minutes) * 10) / 10;
  const fillersPerMinute = Math.round((sum((a) => a.fillers) / minutes) * 10) / 10;
  const vocabularyCefr = vocabularyLevel(answers.map((a) => a.text).join(" "));
  const vocabulary = words ? CEFR_POINTS[vocabularyCefr] : 0;
  const fluency = words ? fluencyOf(wpm, pausesPerMinute, fillersPerMinute) : 0;
  const grammar = grammarOf(
    sum((a) => a.mistakes),
    words,
  );
  const score = Math.round(vocabulary * 0.35 + grammar * 0.35 + fluency * 0.3);
  return {
    level: levelOf(score),
    score,
    fluency,
    grammar,
    vocabulary,
    vocabularyCefr,
    wpm,
    pausesPerMinute,
    fillersPerMinute,
    words,
    seconds: Math.round(seconds),
    sure: words >= 60,
  };
}

/** Why each score is not 100, in plain words. */
export function reasons(s: Summary): { area: "Fluency" | "Grammar" | "Vocabulary"; score: number; why: string[] }[] {
  const fluency: string[] = [];
  if (s.wpm < 110) fluency.push(`You spoke ${s.wpm} words a minute. Ordinary conversation is 110 to 160.`);
  if (s.wpm > 160) fluency.push(`You spoke ${s.wpm} words a minute. A little slower is clearer.`);
  if (s.pausesPerMinute > 0) fluency.push(`You paused about ${s.pausesPerMinute} times a minute.`);
  if (s.fillersPerMinute > 0) fluency.push(`You used about ${s.fillersPerMinute} filler words (um, uh) a minute.`);
  const grammar = s.grammar < 100 ? ["Look at the corrected sentences below."] : [];
  const vocabulary =
    s.vocabulary < 90
      ? [`Most words you used are everyday ones (about ${s.vocabularyCefr}). More exact words raise this score.`]
      : [];
  return [
    { area: "Fluency", score: s.fluency, why: s.fluency < 100 ? fluency : [] },
    { area: "Grammar", score: s.grammar, why: grammar },
    { area: "Vocabulary", score: s.vocabulary, why: vocabulary },
  ];
}
