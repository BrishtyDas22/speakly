import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";

/** The part of a multer file this service needs. */
export interface UploadedAudio {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface CoachInput {
  transcript: string;
  questions: string[];
  level: string | null;
  details: object;
}

const fail = (status: HttpStatus, code: string, message: string) =>
  new HttpException({ error: { code, message } }, status);

@Injectable()
export class SpeechAnalyzerService {
  private readonly log = new Logger("SpeechAnalyzerService");

  /** Sends the recording to the AI service and returns its JSON: { transcript, fluency }. */
  async analyze(audio: UploadedAudio, path = "/speech/fluency"): Promise<unknown> {
    const baseUrl = (process.env.FASTAPI_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
    const timeoutMs = Number(process.env.FASTAPI_TIMEOUT_MS ?? 120_000);

    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(audio.buffer)], { type: audio.mimetype }),
      audio.originalname || "recording.webm",
    );

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      this.log.error(`AI service call failed: ${e instanceof Error ? e.message : String(e)}`);
      throw timedOut
        ? fail(HttpStatus.GATEWAY_TIMEOUT, "AI_TIMEOUT", "The analysis took too long. Please try again.")
        : fail(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI service is not reachable. Please try again.");
    }

    const body: unknown = await res.json().catch(() => null);
    if (res.ok) return body;

    const detail = (body as { detail?: unknown } | null)?.detail;
    if (res.status === 400 && typeof detail === "string") throw fail(HttpStatus.BAD_REQUEST, "BAD_AUDIO", detail);
    this.log.error(`AI service answered ${res.status}: ${JSON.stringify(body)}`);
    throw fail(HttpStatus.BAD_GATEWAY, "AI_FAILED", "The AI service could not analyse the recording.");
  }

  /** Sends the recording to the AI service's grammar check: { transcript, grammar }. */
  grammar(audio: UploadedAudio): Promise<unknown> {
    return this.analyze(audio, "/speech/grammar");
  }

  /** Sends the recording to the AI service's vocabulary check: { transcript, vocabulary }. */
  vocabulary(audio: UploadedAudio): Promise<unknown> {
    return this.analyze(audio, "/speech/vocabulary");
  }

  /** Sends the recording to the pronunciation AI service and returns its JSON. */
  async pronunciation(audio: UploadedAudio, text?: string, readAloud = false): Promise<unknown> {
    const baseUrl = (process.env.FASTAPI_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
    const timeoutMs = Number(process.env.FASTAPI_TIMEOUT_MS ?? 120_000);

    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(audio.buffer)], { type: audio.mimetype }),
      audio.originalname || "recording.webm",
    );
    if (text) form.append("text", text);
    if (readAloud) form.append("read_aloud", "true");

    let res: Response;
    try {
      res = await fetch(`${baseUrl}/v1/speech/pronunciation`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      this.log.error(`AI service call failed: ${e instanceof Error ? e.message : String(e)}`);
      throw timedOut
        ? fail(HttpStatus.GATEWAY_TIMEOUT, "AI_TIMEOUT", "The analysis took too long. Please try again.")
        : fail(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI service is not reachable. Please try again.");
    }

    const body: unknown = await res.json().catch(() => null);
    if (res.ok) return body;

    const detail = (body as { detail?: unknown } | null)?.detail;
    if (res.status === 400 && typeof detail === "string") throw fail(HttpStatus.BAD_REQUEST, "BAD_AUDIO", detail);
    this.log.error(`AI service answered ${res.status}: ${JSON.stringify(body)}`);
    throw fail(HttpStatus.BAD_GATEWAY, "AI_FAILED", "The AI service could not analyse the pronunciation.");
  }

  /** Starts a coaching job in the AI service: { jobId }. Both calls are short, the LLM runs in the background. */
  startCoach(input: CoachInput): Promise<unknown> {
    return this.coachCall("/speech/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  }

  coachStatus(jobId: string): Promise<unknown> {
    return this.coachCall(`/speech/coach/${jobId}`, {});
  }

  private async coachCall(path: string, init: RequestInit): Promise<unknown> {
    const baseUrl = (process.env.FASTAPI_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, { ...init, signal: AbortSignal.timeout(10_000) });
    } catch (e) {
      this.log.error(`AI service call failed: ${e instanceof Error ? e.message : String(e)}`);
      throw fail(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI service is not reachable. Please try again.");
    }
    const body: unknown = await res.json().catch(() => null);
    if (res.ok && body) return body;
    if (res.status === 404 && init.method === "POST") {
      // The running AI service has no coaching route: it is older than this API.
      this.log.error("The AI service has no /speech/coach. Restart it to load the new code.");
      throw fail(HttpStatus.BAD_GATEWAY, "COACH_MISSING", "Personal coaching is not ready on the server.");
    }
    if (res.status === 404) throw fail(HttpStatus.NOT_FOUND, "COACH_GONE", "The coaching was lost. Please try again.");
    this.log.error(`AI service answered ${res.status}`);
    throw fail(HttpStatus.BAD_GATEWAY, "AI_FAILED", "The coaching could not be made. Please try again.");
  }
}
