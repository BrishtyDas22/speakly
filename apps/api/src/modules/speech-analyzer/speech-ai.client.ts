import { Injectable, Logger } from "@nestjs/common";
import { type Analysis, parseAnalysis } from "./speech-shapes";
import { speechConfig } from "./speech.config";

/** The AI service could not give a report. `code` is saved on the session and shown to the learner. */
export class SpeechAiError extends Error {
  constructor(
    readonly code: "AI_UNAVAILABLE" | "TIMEOUT" | "NO_SPEECH" | "AI_ERROR",
    message: string,
  ) {
    super(message);
  }
}

export interface AnalyzeRequest {
  audio: Buffer;
  filename: string;
  topic: string;
  description: string;
  questions: string[];
}

/** HTTP client for POST /speech/analyze of the AI service (services/ai). Only the backend calls it. */
@Injectable()
export class SpeechAiClient {
  private readonly log = new Logger("SpeechAiClient");

  /** The recording as 16 kHz mono WAV (POST /speech/wav). Only the AI service runs ffmpeg. */
  async toWav(audio: Buffer, filename: string): Promise<Buffer> {
    const cfg = speechConfig();
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)]), filename);
    const res = await fetch(`${cfg.aiUrl}/speech/wav`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(cfg.aiTimeoutMs),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  async analyze(req: AnalyzeRequest): Promise<Analysis> {
    const cfg = speechConfig();
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(req.audio)]), req.filename);
    form.append("topic", req.topic);
    form.append("description", req.description);
    form.append("questions", JSON.stringify(req.questions));

    let res: Response;
    try {
      res = await fetch(`${cfg.aiUrl}/speech/analyze`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(cfg.aiTimeoutMs),
      });
    } catch (e) {
      const kind = e instanceof Error ? e.name : "error";
      this.log.warn(`analyze failed: ${kind}`); // never log the transcript or the audio
      if (kind === "TimeoutError") throw new SpeechAiError("TIMEOUT", "The analysis took too long.");
      throw new SpeechAiError("AI_UNAVAILABLE", "The analysis service is not reachable.");
    }

    if (res.status === 422) throw new SpeechAiError("NO_SPEECH", "We could not hear any speech in the recording.");
    if (res.status === 503) throw new SpeechAiError("AI_UNAVAILABLE", "The analysis service is not ready.");
    if (!res.ok) {
      this.log.warn(`analyze answered HTTP ${res.status}`);
      throw new SpeechAiError("AI_ERROR", "The analysis service failed.");
    }

    const analysis = parseAnalysis(await res.json().catch(() => null));
    if (!analysis) throw new SpeechAiError("AI_ERROR", "The analysis service answered in an unexpected shape.");
    return analysis;
  }
}
