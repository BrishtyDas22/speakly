/** One sentence of an answer and, when known, its place in that answer's recording. */
export interface Sentence {
  sentence: string;
  attemptId?: string;
  start?: number;
  end?: number;
}

export const stamp = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;

/** Room kept after the last word of an answer, for a trailing "um". */
const TAIL = 1.5;

/**
 * A sentence's times run from its first ordinary word to its last, so an "um" just outside them would be cut off.
 * This stretches each one to its neighbours.
 */
export const widen = (sentences: Sentence[]): Sentence[] =>
  sentences.map((s, i) => {
    if (s.start === undefined || s.end === undefined) return s;
    const before = i === 0 ? 0 : (sentences[i - 1].end ?? s.start);
    const after = i === sentences.length - 1 ? s.end + TAIL : (sentences[i + 1].start ?? s.end);
    return { ...s, start: Math.min(before, s.start), end: Math.max(after, s.end) };
  });

/** One stretch from the first timed sentence to the last. */
export function span(sentences: Sentence[]): Sentence | null {
  const timed = sentences.filter((s) => s.start !== undefined && s.end !== undefined);
  if (timed.length === 0) return null;
  return {
    sentence: sentences.map((s) => s.sentence).join(" "),
    attemptId: timed[0].attemptId,
    start: timed[0].start,
    end: timed[timed.length - 1].end,
  };
}

const wordsOf = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter((w) => !/^(?:um+|uh+|er+m?|hmm+|ah+)$/.test(w));

/** Where the learner said `said` (a sentence or a piece of one), or null when no sentence clearly matches. */
export function sentenceOf(sentences: Sentence[], said: string): Sentence | null {
  const wanted = wordsOf(said);
  if (wanted.length === 0) return null;
  const whole = ` ${wanted.join(" ")} `;
  const inside = sentences.find((s) => ` ${wordsOf(s.sentence).join(" ")} `.includes(whole));
  if (inside) return inside;
  const parts = sentences.filter((s) => {
    const words = wordsOf(s.sentence);
    return words.length > 2 && whole.includes(` ${words.join(" ")} `);
  });
  if (parts.length) return span(parts);
  let best: Sentence | null = null;
  let share = 0.7;
  for (const s of sentences) {
    const words = new Set(wordsOf(s.sentence));
    const found = wanted.filter((w) => words.has(w)).length / wanted.length;
    if (found >= share) {
      best = s;
      share = found;
    }
  }
  return best;
}
