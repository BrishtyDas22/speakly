import type { Listener } from "../roleplay.types";

/**
 * ===================== THE PLUG-IN POINT FOR THE ASSESSMENT MODEL =====================
 *
 * The queue calls `AssessmentClient.assess()` once per turn, with the learner's FINAL answer to that turn.
 * To connect the real model, implement this interface (or fix `HttpAssessmentClient`) and set
 * ASSESSMENT_MODE=http. Nothing else in the Role Play module has to change.
 * See apps/api/src/modules/roleplay/README.md.
 */
export interface AssessmentInput {
  /** The AI question the learner answered (the service accepts at most 500 characters). */
  question: string;
  /** What a good answer contains (English, one sentence). */
  hint: string;
  /** Who the learner is speaking to; the assessment service uses it to judge politeness. */
  listener: Listener;
  /** Browser speech-to-text. The real service transcribes the audio itself and may ignore this. */
  browserTranscript: string;
  /** Absolute path of the answer as WAV, 16 kHz, mono, 16-bit. Null when there is no audio (mock mode only). */
  wavPath: string | null;
  /** Length of the answer in seconds, measured on the server. */
  seconds: number;
}

/** One sentence the learner said, with the corrected version. */
export interface GrammarSentence {
  said: string;
  corrected: string;
  edits?: unknown[];
}

/**
 * The scores of one answer. Field names follow the assessment service README
 * (`POST /api/turn`) and docs/roleplay/roleplay-SRS.md 4.5. Every field is optional on purpose:
 * the report builder skips what is missing and shows it as "not available".
 * TODO(assessment): confirm the names against the sample JSON files of the assessment team.
 */
export interface AssessmentTurn {
  grammar?: { score?: number; sentences?: GrammarSentence[] };
  relevance?: { score?: number; label?: string };
  wording?: {
    has_request?: boolean;
    /** Politeness of requests, only meaningful when has_request is true. */
    request_average?: number | null;
    direct_commands?: string[];
    informal_words?: string[];
  };
  fluency_hints?: string[];
  seconds_audio?: number;
  [extra: string]: unknown;
}

export interface AssessmentOutput {
  /** Raw answer of `POST /api/transcribe` (the model's own transcript of the audio), stored as is. */
  transcribe: { text?: string; [extra: string]: unknown } | null;
  /** Raw answer of `POST /api/turn`, stored as is. */
  turn: AssessmentTurn;
}

/** Throw this for problems worth retrying (network error, HTTP 500). Anything else fails the job. */
export class RetryableAssessmentError extends Error {}

/** Throw this when the answer cannot be assessed (for example nearly silent audio). The job becomes NOT_ASSESSED. */
export class NotAssessableError extends Error {}

export abstract class AssessmentClient {
  /** True when the model needs the WAV file. The queue converts the audio with ffmpeg first. */
  abstract readonly needsAudio: boolean;
  abstract assess(input: AssessmentInput): Promise<AssessmentOutput>;
}

export const ASSESSMENT_CLIENT = Symbol("ASSESSMENT_CLIENT");
