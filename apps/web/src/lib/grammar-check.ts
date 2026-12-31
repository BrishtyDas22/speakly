// The Speech Analyzer grammar check: the shape of the AI service's answer and small helpers for the report.
import { plain } from "./spoken-blank";

export interface GrammarDrill {
  /** A sentence with a blank, e.g. "She ___ (drink) tea." */
  prompt: string;
  /** The whole sentence the learner should say. */
  answer: string;
}

export interface GrammarMistake {
  /** Where the mistake is inside its sentence. */
  offset: number;
  length: number;
  said: string;
  /** Empty when there is no suggestion. */
  correct: string;
  kind: string;
  title: string;
  why: string;
  drills: GrammarDrill[];
}

export interface GrammarSentence {
  /** Where the sentence starts in the text. */
  start: number;
  said: string;
  corrected: string;
  mistakes: GrammarMistake[];
}

export interface GrammarCheck {
  /** What was said, mistakes included (without "um" and "uh"). */
  text: string;
  wordCount: number;
  /** Only the sentences that have a mistake. */
  sentences: GrammarSentence[];
}

export interface TextPart {
  text: string;
  mistake?: GrammarMistake;
}

/** Cuts `text` into plain parts and mistake parts. `start` is where `text` begins in the whole answer. */
export function markMistakes(text: string, mistakes: (GrammarMistake & { at: number })[]): TextPart[] {
  const parts: TextPart[] = [];
  let done = 0;
  for (const mistake of [...mistakes].sort((a, b) => a.at - b.at)) {
    if (mistake.at < done) continue;
    if (mistake.at > done) parts.push({ text: text.slice(done, mistake.at) });
    parts.push({ text: text.slice(mistake.at, mistake.at + mistake.length), mistake });
    done = mistake.at + mistake.length;
  }
  if (done < text.length) parts.push({ text: text.slice(done) });
  return parts;
}

const DIGITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const comparable = (s: string) => plain(s).replace(/\b(10|\d)\b/g, (n) => DIGITS[Number(n)]);

/** Did the learner say the whole sentence, word for word? */
export function saidSentence(heard: string, sentence: string): boolean {
  const target = comparable(sentence);
  return !!target && ` ${comparable(heard)} `.includes(` ${target} `);
}
