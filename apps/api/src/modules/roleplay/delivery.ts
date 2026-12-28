import { wordCount } from "./flow";

/** One answer, as far as delivery is concerned. */
export interface DeliveryInput {
  transcript: string;
  /** Length of the answer's audio in seconds. */
  seconds: number;
  /** Long silent gaps measured from the audio's loudness (`POST /api/transcribe`). */
  pauses?: { measurable?: boolean; long_pauses?: number | null; longest?: number | null; threshold?: number } | null;
  /** Words counted from the loudness of the audio (about 15 percent off), used when the transcript lost words. */
  audioWords?: number | null;
  /** Fillers counted from the audio by the filler model; the transcript is searched when this is missing. */
  fillers?: number | null;
}

export interface Delivery {
  /** 0 to 100, from pace and long pauses only. Null when neither could be measured. */
  score: number | null;
  paceWpm: number | null;
  paceScore: number | null;
  /** True when some answer's pace came from the audio because speech to text had lost words. */
  paceFromAudio: boolean;
  /** How long a silence must be to count, and how many a minute are normal at that length. */
  longPauseSeconds: number;
  pauseAllowance: number;
  /** Long pauses per minute of audio; null when the audio was too noisy to tell. */
  pausesPerMinute: number | null;
  longPauses: number | null;
  longestPauseSeconds: number | null;
  pauseScore: number | null;
  /** "um", "uh" and similar words heard. Without the filler model this comes from the transcript and is a minimum. */
  fillersHeard: number;
  /** True when every answer's count came from the filler model. */
  fillersFromModel: boolean;
}

const FILLER = /\b(?:um+|uh+|er+m?|hmm+|ah+)\b/gi;
const clamp = (x: number): number => Math.max(0, Math.min(100, x));

/** 100 from 110 to 160 words a minute, falling in a straight line to 0 at 60 and at 220. */
export const paceScore = (wpm: number): number =>
  wpm >= 110 && wpm <= 160 ? 100 : wpm < 110 ? clamp(((wpm - 60) / 50) * 100) : clamp(((220 - wpm) / 60) * 100);

/** 100 up to the allowance, then falling in a straight line to 0 eight pauses a minute above it. */
export const pauseScore = (perMinute: number, allowance = 2): number =>
  clamp(100 - ((perMinute - allowance) / 8) * 100);

/**
 * Ordinary sentence breaks make a one-second gap once or twice a minute, so results measured that way allow 2. A gap
 * of two seconds or more is rarely ordinary, so only 1 a minute is allowed (an estimate, to confirm with users).
 */
const allowanceFor = (seconds: number): number => (seconds >= 2 ? 1 : 2);

/** The transcript is trusted unless it holds under 75 percent of the words the audio suggests. */
const MIN_TRANSCRIPT_SHARE = 0.75;

/**
 * How the answers were delivered: pace and long pauses, both measured from the audio and the transcript length.
 * This describes delivery, not confidence (nothing here measures how the learner felt). Fillers are shown but not
 * scored, because neither count has been checked well enough. Pure, so the maths is easy to test.
 */
export function computeDelivery(answers: DeliveryInput[]): Delivery | null {
  const timed = answers.filter((a) => a.seconds > 0);
  if (timed.length === 0) return null;
  const seconds = timed.reduce((n, a) => n + a.seconds, 0);
  let paceFromAudio = false;
  const words = timed.reduce((n, a) => {
    const said = wordCount(a.transcript);
    if (typeof a.audioWords === "number" && said < MIN_TRANSCRIPT_SHARE * a.audioWords) {
      paceFromAudio = true;
      return n + a.audioWords;
    }
    return n + said;
  }, 0);

  const paceWpm = words > 0 ? Math.round((words / seconds) * 60) : null;
  const measured = timed.filter((a) => a.pauses?.measurable === true && typeof a.pauses.long_pauses === "number");
  const measuredSeconds = measured.reduce((n, a) => n + a.seconds, 0);
  const longPauses = measured.length ? measured.reduce((n, a) => n + (a.pauses?.long_pauses ?? 0), 0) : null;
  const pausesPerMinute =
    longPauses !== null && measuredSeconds > 0 ? Math.round((longPauses / measuredSeconds) * 600) / 10 : null;
  // results stored before the cut-off was recorded used one second
  const longPauseSeconds = Math.max(1, ...measured.map((a) => a.pauses?.threshold ?? 1));
  const pauseAllowance = allowanceFor(longPauseSeconds);
  const longest = measured.reduce((m, a) => Math.max(m, a.pauses?.longest ?? 0), 0);

  const pace = paceWpm === null ? null : Math.round(paceScore(paceWpm));
  const pause = pausesPerMinute === null ? null : Math.round(pauseScore(pausesPerMinute, pauseAllowance));
  const parts = [pace, pause].filter((x): x is number => x !== null);
  return {
    score: parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null,
    paceWpm,
    paceScore: pace,
    paceFromAudio,
    longPauseSeconds,
    pauseAllowance,
    pausesPerMinute,
    longPauses,
    longestPauseSeconds: measured.length ? Math.round(longest * 10) / 10 : null,
    pauseScore: pause,
    fillersHeard: timed.reduce((n, a) => n + (a.fillers ?? a.transcript.match(FILLER)?.length ?? 0), 0),
    fillersFromModel: timed.every((a) => typeof a.fillers === "number"),
  };
}
