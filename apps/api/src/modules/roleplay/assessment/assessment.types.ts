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
  /** Word-level changes; `at` counts words in `said`. */
  edits?: { said: string; fixed: string; at: number; kind: "change" | "remove" | "add" }[];
  said: string;
  corrected: string;
}

/**
 * The scores of one answer. Field names follow the assessment service README
 * (`POST /api/turn`) and docs/roleplay/roleplay-SRS.md 4.5. Every field is optional on purpose:
 * the report builder skips what is missing and shows it as "not available".
 * `HttpAssessmentClient` converts the service's response into this shape.
 */
export interface AssessmentTurn {
  grammar?: { score?: number; sentences?: GrammarSentence[] };
  relevance?: { score?: number; label?: string };
  wording?: {
    has_request?: boolean;
    sentences?: { is_request?: boolean }[];
    /** Politeness of requests, only meaningful when has_request is true. */
    request_average?: number | null;
    direct_commands?: string[];
    informal_words?: string[];
  };
  fluency_hints?: string[];
  /** Word variety of the answer (`POST /api/turn`). */
  vocabulary?: {
    words?: number;
    different?: number;
    variety_per_50?: number | null;
    overused?: { word: string; count?: number }[];
    repeated?: { word: string; count?: number }[];
  };
  /** Pronunciation and voice of the audio (`POST /api/speech`); missing when that call fails, which never fails the turn. */
  speech?: {
    level?: "ok" | "low" | "withheld";
    score?: number | null;
    accuracy?: number | null;
    weak_words?: string[];
    /** `start` and `end` are seconds into the answer's recording. */
    flagged?: { word: string; ipa?: string; start?: number; end?: number }[];
    voice?: { label?: string; energetic_share?: number } | null;
    /** Every word heard: [word, start second, end second]. */
    timings?: [string, number, number][];
  };
  /** Long silent gaps found in the audio (`POST /api/transcribe`), copied here by `HttpAssessmentClient`. */
  pauses?: {
    measurable?: boolean;
    long_pauses?: number | null;
    longest?: number | null;
    pause_seconds?: number | null;
  };
  /** Syllables counted from the loudness of the audio (`POST /api/transcribe`), copied here by `HttpAssessmentClient`. */
  pace?: { syllables?: number | null; words_estimate?: number | null; speech_seconds?: number | null };
  /** "um" and "uh" counted from the audio by the filler model (`POST /api/transcribe`); missing when it is off. */
  fillers?: number;
  seconds_audio?: number;
  [extra: string]: unknown;
}

export interface AssessmentOutput {
  /** Raw answer of `POST /api/transcribe` (the model's own transcript of the audio), stored as is. */
  transcribe: {
    text?: string;
    pauses?: AssessmentTurn["pauses"];
    pace?: AssessmentTurn["pace"];
    [extra: string]: unknown;
  } | null;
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
