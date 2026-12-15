/**
 * Pure flow rules of a Role Play session. No database, no network: easy to unit test.
 * The backend, not the LLM, controls these (turn count, question type, nudge cap, topic cycle).
 */
import type { AnswerQuality, QuestionType, Stage } from "./roleplay.types";

export const STATIC_NUDGE = "Could you tell me a bit more about that?";

const STATIC_NEXT: Record<Stage, string> = {
  warm_up: "Can you tell me a little more about that?",
  explanation: "Which part of this matters most to you, and why?",
  ending: "Looking back at our conversation, what did you enjoy most?",
};

/** Stage of main question `position` (1-based) in a session of `total` questions. */
export function stageFor(position: number, total: number, warmUp = 2): Stage {
  if (position <= warmUp) return "warm_up";
  if (position >= total) return "ending";
  return "explanation";
}

/** Only explanation questions need the depth rule (an answer, a reason and speaking time). */
export function typeFor(stage: Stage): QuestionType {
  return stage === "explanation" ? "explain" : "short";
}

export const wordCount = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

export interface LocalDecisionInput {
  type: QuestionType;
  durationS: number;
  minSeconds: number | null;
  /** Words that also meet the speaking-time rule (MIN_EXPLAIN_WORDS). */
  minWords: number;
  transcript: string;
  nudgesUsed: number;
  maxNudges: number;
  isLastTurn: boolean;
  nextPosition: number;
  totalTurns: number;
  warmUpTurns: number;
}

export interface LocalDecision {
  decision: "nudge" | "next" | "complete";
  quality: AnswerQuality;
  durationOk: boolean;
  hasReason: boolean;
  /** The nudge or the next question; empty when the session completes. */
  text: string;
  nextStage: Stage | null;
}

/**
 * Used only when the engine cannot be reached. The depth rule is applied with plain numbers:
 * speaking time, and at least 20 words as a stand-in for "an answer plus a reason".
 */
export function localDecision(i: LocalDecisionInput): LocalDecision {
  const words = wordCount(i.transcript);
  const needsDepth = i.type === "explain";
  // Enough speech = long enough OR enough words. The "has a reason" fallback below is a separate check.
  const durationOk = !needsDepth || i.durationS >= (i.minSeconds ?? 0) || words >= i.minWords;
  const hasReason = !needsDepth || words >= 20;
  const sufficient = words >= 4 && durationOk && hasReason;
  const quality: AnswerQuality =
    words === 0
      ? "unintelligible"
      : words < 4
        ? "too_short"
        : sufficient
          ? "ok"
          : needsDepth && !hasReason
            ? "no_reason"
            : "too_short";

  if (!sufficient && i.nudgesUsed < i.maxNudges) {
    return { decision: "nudge", quality, durationOk, hasReason, text: STATIC_NUDGE, nextStage: null };
  }
  if (i.isLastTurn) {
    return { decision: "complete", quality, durationOk, hasReason, text: "", nextStage: null };
  }
  const nextStage = stageFor(i.nextPosition, i.totalTurns, i.warmUpTurns);
  return { decision: "next", quality, durationOk, hasReason, text: STATIC_NEXT[nextStage], nextStage };
}

export interface TopicChoice<T> {
  seed: T;
  /** The cycle this topic belongs to. A new cycle starts when the learner has used every active topic. */
  cycle: number;
}

/**
 * Surprise Me topic choice. A learner gets every active topic once before any topic comes back.
 * `usedInCycle` are the topic ids already used in `cycle`.
 */
export function chooseTopic<T extends { id: string }>(
  active: readonly T[],
  usedInCycle: ReadonlySet<string>,
  cycle: number,
  random: () => number = Math.random,
): TopicChoice<T> {
  if (active.length === 0) throw new Error("no active topics");
  let candidates = active.filter((s) => !usedInCycle.has(s.id));
  let nextCycle = cycle;
  if (candidates.length === 0) {
    candidates = [...active];
    nextCycle = cycle + 1;
  }
  return { seed: candidates[Math.floor(random() * candidates.length)], cycle: nextCycle };
}
