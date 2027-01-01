import type { AssessmentTurn } from "./assessment/assessment.types";
import { wordCount } from "./flow";

/** Points lost for each mistake per 100 words. */
const POINTS_PER_MISTAKE = 10;
/** Below this relevance an answer earns only part of its grammar marks, down to none when fully off topic. */
const ON_TOPIC = 50;
/** An answer shorter than this earns only part of its grammar marks: there was little to get wrong. */
const FULL_LENGTH_WORDS = 8;

export interface GrammarMark {
  score: number;
  /** Why marks were held back beyond the mistakes themselves. */
  offTopic: boolean;
  short: boolean;
}

/**
 * The grammar mark of one answer, from how often it has mistakes. The assessment service's own score is the share of
 * sentences without any mistake, which punishes long sentences and gives "What about you?" full marks.
 * Returns null when the sentences are not there to count.
 */
export function grammarMark(turn: AssessmentTurn): GrammarMark | null {
  const sentences = turn.grammar?.sentences;
  if (!sentences?.length) return null;
  const words = sentences.reduce((n, s) => n + wordCount(s.said ?? ""), 0);
  if (words === 0) return null;
  const mistakes = sentences.reduce(
    (n, s) => n + (s.edits ? s.edits.length : s.corrected && s.said?.trim() !== s.corrected.trim() ? 1 : 0),
    0,
  );
  const correct = Math.max(0, 100 - (POINTS_PER_MISTAKE * mistakes * 100) / words);
  const relevance = turn.relevance?.score;
  const topic = typeof relevance === "number" ? Math.min(1, relevance / ON_TOPIC) : 1;
  const length = Math.min(1, words / FULL_LENGTH_WORDS);
  return { score: Math.round(correct * topic * length), offTopic: topic < 1, short: length < 1 };
}
