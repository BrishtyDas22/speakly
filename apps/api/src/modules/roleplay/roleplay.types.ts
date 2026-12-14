export type Stage = "warm_up" | "explanation" | "ending";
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
  decision: "NUDGE" | "NEXT" | "COMPLETE";
  turnsCompleted: number;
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
  };
}

export interface CurrentUserInfo {
  id: string;
  email: string;
}
