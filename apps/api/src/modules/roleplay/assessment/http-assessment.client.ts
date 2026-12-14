import { readFile } from "node:fs/promises";
import { Injectable } from "@nestjs/common";
import { roleplayConfig } from "../roleplay.config";
import {
  AssessmentClient,
  type AssessmentInput,
  type AssessmentOutput,
  type AssessmentTurn,
  NotAssessableError,
  RetryableAssessmentError,
} from "./assessment.types";

/** Both error formats of the assessment service: { "error": "message" } and { "error": { "code", "message" } }. */
function errorMessage(body: unknown, status: number): string {
  const err = (body as { error?: unknown } | null)?.error;
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return `HTTP ${status}`;
}

/**
 * The real assessment service (ASSESSMENT_MODE=http), see the assessment team's README:
 *   1. POST /api/transcribe  raw WAV bytes as the body (not multipart)  -> { text }
 *   2. POST /api/turn        JSON { question, answer, listener, hint }  -> grammar, relevance, wording, fluency_hints
 * `answer` is the service's own transcript from step 1, not the browser's. The service handles one
 * request at a time and is local only (no auth), so the backend must run on the same machine.
 *
 * TODO(assessment): written from the README before the sample JSON files were available.
 * Check the field names in `AssessmentTurn` and the limits (audio 0.6-120 s, 8 MB) against the real service.
 */
@Injectable()
export class HttpAssessmentClient extends AssessmentClient {
  readonly needsAudio = true;

  async assess(input: AssessmentInput): Promise<AssessmentOutput> {
    if (!input.wavPath) throw new NotAssessableError("There is no audio for this answer.");
    const cfg = roleplayConfig();

    const wav = await readFile(input.wavPath);
    const transcribe = await this.call<{ text?: string }>(`${cfg.assessmentUrl}/api/transcribe`, {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: new Uint8Array(wav),
    });

    const answer = (transcribe.text ?? "").trim() || input.browserTranscript.trim();
    const turn = await this.call<AssessmentTurn>(`${cfg.assessmentUrl}/api/turn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: input.question.slice(0, 500),
        answer: answer.slice(0, 2000),
        listener: input.listener,
        hint: input.hint,
      }),
    });
    return { transcribe, turn };
  }

  private async call<T>(url: string, init: RequestInit): Promise<T> {
    let res: Response;
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(roleplayConfig().assessmentTimeoutMs) });
    } catch (e) {
      throw new RetryableAssessmentError(`assessment service unreachable (${e instanceof Error ? e.name : "error"})`);
    }
    const body: unknown = await res.json().catch(() => null);
    if (res.ok) return body as T;
    const message = errorMessage(body, res.status);
    if (res.status >= 500) throw new RetryableAssessmentError(message);
    if (res.status === 400) throw new NotAssessableError(message); // for example nearly silent audio: never retried
    throw new Error(message);
  }
}
