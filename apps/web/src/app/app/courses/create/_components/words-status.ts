import { parseWords } from "../../_components/word-list";

/** The learner must give exactly this many different words. The API checks the same number. */
export const AI_WORD_COUNT = 10;

export interface WordsStatus {
  words: string[];
  ready: boolean;
  /** What the learner should do next, in plain words. */
  hint: string;
}

/** Counts the words in the box (one per line or separated by commas) and says what is missing. */
export function wordsStatus(text: string): WordsStatus {
  const words = parseWords(text);
  const n = words.length;
  if (n === AI_WORD_COUNT) return { words, ready: true, hint: "Ready. The course will use exactly these words." };
  if (n === 0)
    return { words, ready: false, hint: `Type ${AI_WORD_COUNT} words, one per line or separated by commas.` };
  if (n < AI_WORD_COUNT) {
    const left = AI_WORD_COUNT - n;
    return { words, ready: false, hint: `Add ${left} more word${left === 1 ? "" : "s"}.` };
  }
  const extra = n - AI_WORD_COUNT;
  return {
    words,
    ready: false,
    hint: `Remove ${extra} word${extra === 1 ? "" : "s"}. It must be exactly ${AI_WORD_COUNT}.`,
  };
}
