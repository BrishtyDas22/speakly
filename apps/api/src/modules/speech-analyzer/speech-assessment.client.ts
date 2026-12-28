import { Injectable } from "@nestjs/common";

const TIMEOUT_MS = 600_000; // the service handles one request at a time, so a call may wait its turn

/** What this part reads from the speech assessment service's answer about one part of a recording. */
export interface PartResult {
  transcript: string;
  grammar?: { score?: number; sentences?: { said: string; corrected: string }[] };
  relevance?: { score?: number; label?: string };
  fluencyHints?: { repeats?: { phrase: string; times: number }[]; long_stretches?: { words: number }[] };
  speech?: {
    level?: string;
    score?: number | null;
    weak_words?: string[];
    flagged?: { word: string; ipa?: string }[];
    voice?: { label?: string; energetic_share?: number } | null;
  };
  mock?: boolean;
}

/** The recording had nothing to score, for example silence. */
export class NothingHeardError extends Error {}

/** `POST /api/transcribe`, `/api/turn` and `/api/speech` of the speech assessment service (ASSESSMENT_URL). */
@Injectable()
export class SpeechAssessmentClient {
  private readonly url = (process.env.ASSESSMENT_URL ?? "http://127.0.0.1:8770").replace(/\/$/, "");

  async assess(wav: Buffer, question: string): Promise<PartResult> {
    const body = new Uint8Array(wav);
    const audio = { "Content-Type": "audio/wav" };
    const heard = await this.post<{ text?: string }>("/api/transcribe", audio, body);
    const transcript = (heard.text ?? "").trim();
    if (!transcript) throw new NothingHeardError("Nothing could be heard.");

    const turn = await this.post<PartResult & { fluency_hints?: PartResult["fluencyHints"] }>(
      "/api/turn",
      { "Content-Type": "application/json" },
      // the service requires a listener; this part does not show politeness, so it has no effect on the report
      JSON.stringify({ question: question.slice(0, 500), answer: transcript.slice(0, 2000), listener: "colleague" }),
    );
    // optional: without pronunciation the recording is still scored
    const speech = await this.post<PartResult["speech"]>(
      "/api/speech",
      { ...audio, "X-Transcript": encodeURIComponent(transcript.slice(0, 2000)) },
      body,
    ).catch(() => undefined);
    return { ...turn, transcript, fluencyHints: turn.fluency_hints, speech };
  }

  private async post<T>(path: string, headers: Record<string, string>, body: string | Uint8Array<ArrayBuffer>) {
    const response = await fetch(`${this.url}${path}`, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 400) throw new NothingHeardError("Nothing could be heard.");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  }
}
