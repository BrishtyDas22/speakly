import { Injectable, Logger } from "@nestjs/common";
import { roleplayConfig } from "./roleplay.config";
import type { EngineNextResult, EngineStartResult } from "./roleplay.types";

/** The engine could not be used (down, too slow, or it answered with an error). The caller falls back. */
export class EngineUnavailableError extends Error {}

/**
 * HTTP client for the Conversation Engine (FastAPI). Only the backend calls it, with the service key.
 * One retry on a network error or a 5xx; a 4xx means our request is wrong, so it is not retried.
 */
export interface GrammarLesson {
  /** The right sentence, when the highlighted correction is wrong. */
  better?: string;
  /** Why the highlighted change can be ignored; there is no rule then. */
  note?: string;
  rule: string;
  explanation: string;
  examples: string[];
  drills: { sentence: string; answer: string; hint: string }[];
}

export interface PolitenessTurn {
  utterance: string;
  speaker_role: string;
  listener_role: string;
  turn_index: number;
  conversation_history: { role: string; text: string }[];
}

export interface PolitenessResult {
  linguistic_formality_score: number;
  contextual_appropriateness_score: number;
  speech_act: string;
  previous_turn_tone: string;
  detected_strategies: { bucket: string; kind: string; text: string }[];
  flagged_spans: { text: string; issue: string; severity: string; rewrite: string }[];
  fairness_note: string;
}

@Injectable()
export class EngineClient {
  private readonly log = new Logger("EngineClient");

  start(body: unknown): Promise<EngineStartResult> {
    return this.post<EngineStartResult>("start", body);
  }

  next(body: unknown): Promise<EngineNextResult> {
    return this.post<EngineNextResult>("next-question", body);
  }

  /** One request for the whole session's relevance feedback. */
  feedback(body: {
    answers: { position: number; question: string; hint: string; answer: string }[];
  }): Promise<{ items: { position: number; shortfall: string; improve: string; example?: string }[] }> {
    return this.post("feedback", body);
  }

  /** One request: politeness in context for every answer of the session, in the order sent. */
  politeness(body: { turns: PolitenessTurn[] }): Promise<{ items: (PolitenessResult | null)[] }> {
    return this.post("politeness", body);
  }

  /** One request for other words to use instead of the ones the learner repeated. */
  alternatives(body: {
    level: string;
    words: { word: string; sentences: string[] }[];
  }): Promise<{ items: { word: string; alternatives: { word: string; example: string }[] }[] }> {
    return this.post("alternatives", body);
  }

  /** One request for the rule and a drill behind each grammar correction. */
  grammar(body: {
    level: string;
    items: { id: number; said: string; corrected: string }[];
  }): Promise<{ items: ({ id: number; valid: boolean } & GrammarLesson)[] }> {
    return this.post("grammar", body);
  }

  /** How to say one word and what it means. */
  word(word: string): Promise<{ word: string; say: string; meaning: string; example: string }> {
    return this.post("word", { word });
  }

  /** Text of one spoken answer, or null if it could not be had (the caller keeps the browser's text). */
  async transcribe(audio: Uint8Array): Promise<string | null> {
    const cfg = roleplayConfig();
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(audio)]), "answer");
    try {
      const res = await fetch(`${cfg.engineUrl}/v1/roleplay/transcribe`, {
        method: "POST",
        headers: cfg.engineServiceKey ? { "X-Service-Key": cfg.engineServiceKey } : {},
        body: form,
        signal: AbortSignal.timeout(cfg.liveSttTimeoutMs),
      });
      if (res.ok) return ((await res.json()) as { text: string }).text.trim() || null;
      this.log.warn(`engine transcribe failed: HTTP ${res.status}`);
    } catch (e) {
      this.log.warn(`engine transcribe failed: ${e instanceof Error ? e.name : "error"}`);
    }
    return null;
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const cfg = roleplayConfig();
    const url = `${cfg.engineUrl}/v1/roleplay/${path}`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (cfg.engineServiceKey) headers["X-Service-Key"] = cfg.engineServiceKey;

    let lastKind = "unknown";
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(cfg.engineTimeoutMs),
        });
        if (res.ok) return (await res.json()) as T;
        lastKind = `HTTP ${res.status}`;
        if (res.status < 500) break; // our request is wrong: retrying will not help
      } catch (e) {
        lastKind = e instanceof Error ? e.name : "error"; // TimeoutError, TypeError (network), ...
      }
    }
    this.log.warn(`engine ${path} failed: ${lastKind}`); // never log the request body (learner text)
    throw new EngineUnavailableError(lastKind);
  }
}
