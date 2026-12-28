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

/** The parts of `POST /api/turn` whose shape differs from `AssessmentTurn`: the service sends objects, the report shows text. */
interface ServiceTurn extends Omit<AssessmentTurn, "wording" | "fluency_hints"> {
  wording?: Omit<NonNullable<AssessmentTurn["wording"]>, "direct_commands" | "informal_words"> & {
    direct_commands?: { text: string; suggestion: string }[];
    informal_words?: { text: string; suggestion: string }[];
  };
  fluency_hints?: {
    repeats?: { phrase: string; times: number }[];
    long_stretches?: { words: number }[];
  };
}

/** Turns the service's objects into the lines of text the report expects. */
export function toAssessmentTurn(raw: ServiceTurn): AssessmentTurn {
  const { wording, fluency_hints: fluency, ...rest } = raw;
  const better = (item: { text: string; suggestion: string }) => `${item.text} → ${item.suggestion}`;
  return {
    ...rest,
    ...(wording && {
      wording: {
        ...wording,
        direct_commands: (wording.direct_commands ?? []).map(better),
        informal_words: (wording.informal_words ?? []).map(better),
      },
    }),
    fluency_hints: [
      ...(fluency?.repeats ?? []).map((r) => `You said "${r.phrase}" ${r.times} times in a row.`),
      ...(fluency?.long_stretches ?? []).map((l) => `A stretch of ${l.words} words had no pause or linking word.`),
    ],
  };
}

/**
 * The real assessment service (ASSESSMENT_MODE=http), see the assessment team's README:
 *   1. POST /api/transcribe  raw WAV bytes as the body (not multipart)  -> { text }
 *   2. POST /api/turn        JSON { question, answer, listener, hint }  -> grammar, relevance, wording, fluency_hints, vocabulary
 *   3. POST /api/speech      raw WAV bytes, header X-Transcript (URL-encoded)  -> pronunciation and voice (optional)
 * `answer` is the service's own transcript from step 1, not the browser's. The service handles one
 * request at a time and is local only (no auth), so the backend must run on the same machine.
 *
 * Field names are checked against the service's real response; `toAssessmentTurn` converts the parts that differ.
 */
@Injectable()
export class HttpAssessmentClient extends AssessmentClient {
  readonly needsAudio = true;

  async assess(input: AssessmentInput): Promise<AssessmentOutput> {
    if (!input.wavPath) throw new NotAssessableError("There is no audio for this answer.");
    const cfg = roleplayConfig();

    const wav = await readFile(input.wavPath);
    const transcribe = await this.call<{
      text?: string;
      pauses?: AssessmentTurn["pauses"];
      pace?: AssessmentTurn["pace"];
      fillers?: number;
    }>(`${cfg.assessmentUrl}/api/transcribe`, {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: new Uint8Array(wav),
    });

    const answer = (transcribe.text ?? "").trim() || input.browserTranscript.trim();
    const turn = await this.call<ServiceTurn>(`${cfg.assessmentUrl}/api/turn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: input.question.slice(0, 500),
        answer: answer.slice(0, 2000),
        listener: input.listener,
        hint: input.hint,
      }),
    });
    const speech = await this.speech(cfg.assessmentUrl, wav, answer);
    return {
      transcribe,
      turn: {
        ...toAssessmentTurn(turn),
        ...(speech && { speech }),
        ...(transcribe.pauses && { pauses: transcribe.pauses }),
        ...(transcribe.pace && { pace: transcribe.pace }),
        ...(typeof transcribe.fillers === "number" && { fillers: transcribe.fillers }),
      },
    };
  }

  /** Pronunciation and voice. Optional: if this call fails the answer is still scored without it. */
  private async speech(baseUrl: string, wav: Buffer, answer: string): Promise<AssessmentTurn["speech"] | null> {
    if (!answer) return null;
    try {
      return await this.call<NonNullable<AssessmentTurn["speech"]>>(`${baseUrl}/api/speech`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav", "X-Transcript": encodeURIComponent(answer.slice(0, 2000)) },
        body: new Uint8Array(wav),
      });
    } catch {
      return null;
    }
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
