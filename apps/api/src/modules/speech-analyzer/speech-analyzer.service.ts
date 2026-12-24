import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";

/** The part of a multer file this service needs. */
export interface UploadedAudio {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const fail = (status: HttpStatus, code: string, message: string) =>
  new HttpException({ error: { code, message } }, status);

@Injectable()
export class SpeechAnalyzerService {
  private readonly log = new Logger("SpeechAnalyzerService");

  /** Sends the recording to the AI service and returns its JSON: { transcript, fluency }. */
  async analyze(audio: UploadedAudio): Promise<unknown> {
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
      res = await fetch(`${baseUrl}/speech/analyze`, {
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

  /** Sends the recording to the pronunciation AI service and returns its JSON. */
  async pronunciation(audio: UploadedAudio): Promise<unknown> {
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
}
