export type Stage = "warm_up" | "explanation" | "ending" | "extra";
export type QuestionType = "explain" | "short";
export type Listener = "client" | "manager" | "colleague" | "friend";
export type AnswerQuality = "ok" | "too_short" | "no_reason" | "off_topic" | "unintelligible";

export const LISTENERS: readonly Listener[] = ["client", "manager", "colleague", "friend"];

// ───────────── Conversation Engine (FastAPI) contract, see docs/roleplay/roleplay-SRS.md 4.4 ─────────────

export interface EngineScenario {
  setting: string;
  ai_role: string;
  user_role: string;
  goal: string;
  level: string;
  listener: Listener;
}

export interface EngineQuestion {
  text: string;
  type: QuestionType;
  hint: string;
  listener: Listener;
  min_seconds: number | null;
}

export interface EngineMeta {
  provider: string;
  fallback: boolean;
}

export type EngineStartResult =
  | {
      status: "accepted";
      topic_id: string;
      topic_title: string;
      scenario: EngineScenario;
      first_question: EngineQuestion;
      meta: EngineMeta;
    }
  | { status: "needs_clarification"; message: string; suggestions: string[]; meta: EngineMeta }
  | { status: "rejected"; reason_code: string; message: string; meta: EngineMeta };

export interface EngineNextResult {
  decision: "nudge" | "next" | "complete";
  reaction: string;
  question: EngineQuestion | null;
  stage: Stage | null;
  answer_quality: AnswerQuality;
  depth: { duration_ok: boolean; has_reason: boolean };
  meta: EngineMeta;
}

// ───────────── What the frontend receives, see docs/roleplay/roleplay-SRS.md 4.3 ─────────────

export interface QuestionView {
  position: number;
  attempt: number;
  text: string;
  type: QuestionType;
  minSeconds: number | null;
}

export interface AnswerResponse {
  status: "ACTIVE" | "COMPLETED";
  /** CHECKPOINT = the 5 required questions are done; the learner now chooses to continue or end. */
  decision: "NUDGE" | "NEXT" | "COMPLETE" | "CHECKPOINT";
  turnsCompleted: number;
  totalTurns: number;
  /** Set with CHECKPOINT: what the system asks (spoken and shown). */
  checkpoint?: CheckpointView;
  nudgesLeft?: number;
  /** A short friendly reaction to the answer, shown before the question. */
  reaction: string;
  question?: QuestionView;
  /** What the engine decided; the frontend shows it while testing. */
  debug: {
    quality: AnswerQuality;
    durationOk: boolean;
    hasReason: boolean;
    provider: string;
    fallback: boolean;
    durationS: number;
    /** The answer as our own model heard it, when live transcription is on. */
    transcript?: string;
  };
}

export interface CheckpointView {
  text: string;
  /** True while the learner may answer by voice; false = only the buttons are left. */
  voice: boolean;
}

/** The answer to POST /sessions/:id/checkpoint. */
export interface CheckpointResponse {
  status: "ACTIVE" | "COMPLETED";
  decision: "CONTINUE" | "END" | "UNCLEAR";
  totalTurns: number;
  turnsCompleted: number;
  /** Spoken before the next question (CONTINUE) or a goodbye (END). */
  reaction: string;
  /** The first bonus question (CONTINUE). */
  question?: QuestionView;
  /** Asked again (UNCLEAR). */
  checkpoint?: CheckpointView;
}

export interface CurrentUserInfo {
  id: string;
  email: string;
}
