/**
 * Pure flow rules of a Role Play session. No database, no network: easy to unit test.
 * The backend, not the LLM, controls these (turn count, question type, nudge cap, topic cycle).
 */
import type { AnswerQuality, QuestionType, Stage } from "./roleplay.types";

export const STATIC_NUDGE = "Could you tell me a bit more about that?";

export const STATIC_NEXT: Record<Stage, string> = {
  warm_up: "Can you tell me a little more about that?",
  explanation: "Which part of this matters most to you, and why?",
  ending: "Looking back at our conversation, what did you enjoy most?",
  extra: "What else comes to your mind about this topic?",
};

/** Bonus questions when the engine is down: a different one each time (picked by position). */
export const STATIC_EXTRA = [
  "What else comes to your mind about this topic?",
  "Is there anything you would do differently next time?",
  "What was the hardest part for you?",
  "What advice would you give to a friend in this situation?",
  "What do you enjoy most about it?",
  "How has this changed for you over the years?",
  "What would make this experience even better for you?",
  "Can you tell me about a moment you remember well?",
];
export const staticExtra = (position: number): string => STATIC_EXTRA[position % STATIC_EXTRA.length];

export const CHECKPOINT_TEXT =
  "You've completed all the main questions. Would you like to keep practising with a few more questions, or end here?";
export const CHECKPOINT_RETRY_TEXT =
  "Sorry, I didn't catch that. Please say continue to keep practising, or end to finish. You can also use the buttons.";
export const CONTINUE_LEAD = "Great, let's keep going!";

/** Stage of main question `position` (1-based) in a session of `total` questions. Past `total` = bonus questions. */
export function stageFor(position: number, total: number, warmUp = 2): Stage {
  if (position <= warmUp) return "warm_up";
  if (position > total) return "extra";
  if (position === total) return "ending";
  return "explanation";
}

export type CheckpointChoice = "continue" | "end" | "unclear";

const END_WORDS =
  /\b(end|stop|finish|finished|done|quit|enough|no|nope|nah|exit|that'?s all|i'?m done|no more|not now)\b/;
const CONTINUE_WORDS =
  /\b(continue|keep going|go on|go ahead|carry on|more|again|another|yes|yeah|yep|yup|sure|ok|okay|of course|let'?s go|why not)\b/;
const NEGATED_STOP = /\b(don'?t|do not|not)\s+(want\s+to\s+)?(stop|end|finish|finished|quit|done|enough)\b/;

/**
 * What the learner said at the checkpoint. Plain words, no LLM: the choice ends or extends a session,
 * so a doubtful answer must stay "unclear" and never guess.
 */
export function classifyCheckpoint(transcript: string): CheckpointChoice {
  // "not sure" is a doubt, not a "sure".
  const t = transcript
    .toLowerCase()
    .replace(/[^a-z' ]+/g, " ")
    .replace(/\bnot\s+(very\s+|really\s+)?sure\b/g, " ");
  if (NEGATED_STOP.test(t)) return "continue"; // "I don't want to stop", "I'm not done yet"
  const wantsEnd = END_WORDS.test(t);
  const wantsMore = CONTINUE_WORDS.test(t);
  if (wantsEnd && wantsMore) {
    // "yes, let's stop" = end; anything else mixed is not safe to guess.
    return /\b(stop|end|finish|quit|done|enough)\b/.test(t) ? "end" : "unclear";
  }
  if (wantsEnd) return "end";
  if (wantsMore) return "continue";
  return "unclear";
}

// Words that can surround a request to leave without changing it.
const PADDING =
  /\b(um+|uh+|erm?|hmm+|please|thank you( (very|so) much)?|thanks|okay|ok|so|and|yeah|yes|no|well|actually|i think|for now|right now|now|good ?bye|bye)\b/g;
const LEAVE_REQUEST =
  /^((i (want|would like|wanna|need)( to)?|i'd like( to)?|let'?s|can (we|you|i)|could (we|you|i)|we can) )?(end|stop|finish|close|quit|exit)( (here|it here|(this |the |our )?(chat|conversation|session|practice)( here)?))?$/;

/** In a main question a longer answer that merely contains such a sentence is still an answer. */
export const MAX_END_REQUEST_WORDS = 25;

/**
 * Whether an answer is really the learner asking to finish. Much stricter than the checkpoint: an answer
 * may well talk about stopping or ending something, so a whole sentence has to be the request and nothing else.
 */
export function asksToEnd(transcript: string): boolean {
  const sentences = transcript
    .toLowerCase()
    .replace(/’/g, "'")
    .split(/[.!?]+/)
    .map((s) =>
      s
        .replace(/[^a-z' ]+/g, " ")
        .replace(PADDING, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  if (sentences.length === 1 && /^i( a|')m (done|finished)$/.test(sentences[0])) return true;
  // A single bare word ("Stop.") inside a longer answer is not a request.
  return sentences.some((s) => LEAVE_REQUEST.test(s) && (sentences.length === 1 || s.includes(" ")));
}

/** Asked before a chat is ended by voice: people also say "I'm done" as a normal answer. */
export const END_CONFIRM_TEXT = "Do you want to end the chat? Say yes to end it, or no to go on.";
export const END_DECLINED_LEAD = "Okay, let's go on.";

const bare = (said: string): string =>
  said
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^a-z' ]+/g, " ")
    .replace(/\b(um+|uh+|erm?|hmm+|please|thank you|thanks)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A clear yes to END_CONFIRM_TEXT, and nothing else ("yes, I'm done with the report" is not one). */
export function isEndYes(said: string): boolean {
  const t = bare(said);
  return (
    (/^((yes|yeah|yep|yup|sure|ok|okay|of course)( |$))*(i do|(i want to )?(end|stop)( it| the chat| here)?)?$/.test(
      t,
    ) &&
      t !== "") ||
    asksToEnd(said)
  );
}

/** A plain no to END_CONFIRM_TEXT: the question is asked again. Anything else is taken as an answer. */
export function isEndNo(said: string): boolean {
  const t = bare(said);
  return (
    t !== "" &&
    /^((no|nope|nah)( |$))*(i don'?t( want to( (end|stop)( it| the chat)?)?)?|not (yet|now)|(let'?s )?(continue|go on|keep going|carry on))?$/.test(
      t,
    )
  );
}

/** Whether the words name the chat itself, so it is still a request to leave after one "no". */
export const namesTheChat = (said: string): boolean => /\b(chat|conversation|session|practice)\b/i.test(said);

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
  const text = nextStage === "extra" ? staticExtra(i.nextPosition) : STATIC_NEXT[nextStage];
  return { decision: "next", quality, durationOk, hasReason, text, nextStage };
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

/**
 * Several different Surprise Me topics at once, for the topic offer (the first one plus the ones a learner
 * can switch to). Topics not yet used in `cycle` come first; when they run out, the rest come from the next
 * cycle. Returns fewer than `count` only when there are fewer active topics.
 */
export function chooseTopics<T extends { id: string }>(
  active: readonly T[],
  usedInCycle: ReadonlySet<string>,
  cycle: number,
  count: number,
  random: () => number = Math.random,
): TopicChoice<T>[] {
  if (active.length === 0) throw new Error("no active topics");
  const shuffle = (list: T[]): T[] => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const unused = shuffle(active.filter((s) => !usedInCycle.has(s.id)));
  const choices: TopicChoice<T>[] = unused.slice(0, count).map((seed) => ({ seed, cycle }));
  if (choices.length < count) {
    const taken = new Set(choices.map((c) => c.seed.id));
    const rest = shuffle(active.filter((s) => !taken.has(s.id)));
    for (const seed of rest.slice(0, count - choices.length)) choices.push({ seed, cycle: cycle + 1 });
  }
  return choices;
}
