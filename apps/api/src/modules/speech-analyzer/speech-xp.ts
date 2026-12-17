import { speechConfig } from "./speech.config";

export interface XpInput {
  /** How many questions the topic has. All of them are answered in the one recording. */
  questions: number;
  /** Relevance skill score from the AI (0–100). Null when the AI did not send one. */
  relevance: number | null;
}

/**
 * XP for one finished Speech Analyzer session. The rule is the one the dashboard shows:
 * +20 XP per answer and +50 XP for a full session.
 *
 * The learner answers all questions in one recording and we do not split it per question, so an
 * on-topic recording counts as every question answered. A recording that is not about the topic
 * earns nothing, so a learner cannot farm XP by talking about something else.
 * If the AI sent no relevance score we do not hold that against the learner.
 */
export function xpForSession({ questions, relevance }: XpInput): number {
  const { xpPerAnswer, xpFullSession, xpMinRelevance } = speechConfig();
  if (relevance !== null && relevance < xpMinRelevance) return 0;
  return xpPerAnswer * questions + xpFullSession;
}

/** Reads skills.relevance.score from the AI answer, or null when it is missing or not a number. */
export function relevanceOf(skills: unknown): number | null {
  const score = (skills as { relevance?: { score?: unknown } } | null | undefined)?.relevance?.score;
  return typeof score === "number" && Number.isFinite(score) ? score : null;
}
