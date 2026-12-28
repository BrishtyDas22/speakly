import { Injectable, ServiceUnavailableException } from "@nestjs/common";

/** What the course AI needs from a model: send instructions and a request, get back JSON. */
export interface JsonModel {
  generateJson(system: string, prompt: string, schema: Record<string, unknown>): Promise<unknown>;
}

export const JSON_MODEL = Symbol("JSON_MODEL");

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
// Tried in this order. GEMINI_MODEL (if set) goes first. A model that is retired (404), busy (503) or out of quota (429) is skipped.
const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];
// One try can ask up to 2 models, and the service tries twice: 4 x 20 s = 80 s at worst, under the 120 s web proxy limit.
const CALL_TIMEOUT_MS = 20_000;
const SKIP_STATUS = new Set([404, 429, 500, 502, 503, 504]);

/**
 * Google Gemini over plain HTTPS (no extra package). The key comes from GEMINI_API_KEY in apps/api/.env
 * and is only ever sent to Google in the `x-goog-api-key` header; it is never logged or returned.
 */
@Injectable()
export class GeminiClient implements JsonModel {
  async generateJson(system: string, prompt: string, schema: Record<string, unknown>): Promise<unknown> {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) throw new ServiceUnavailableException("The course AI is not set up yet (GEMINI_API_KEY is missing).");
    const own = process.env.GEMINI_MODEL?.trim();
    const models = own ? [own, ...DEFAULT_MODELS.filter((m) => m !== own)] : DEFAULT_MODELS;
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.4 },
    });

    let res: Response | null = null;
    let lastStatus = 0;
    for (const model of models) {
      try {
        res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body,
          signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
        });
      } catch {
        res = null; // timed out or no network: try the next model
        continue;
      }
      if (res.ok) break;
      lastStatus = res.status;
      const retry = SKIP_STATUS.has(res.status);
      res = null;
      if (!retry) break; // a bad key or bad request will not get better with another model
    }
    if (!res) {
      throw new ServiceUnavailableException(
        lastStatus
          ? `The course AI is unavailable right now (status ${lastStatus}).`
          : "The course AI did not answer in time. Please try again.",
      );
    }

    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new ServiceUnavailableException("The course AI returned an empty answer.");
    try {
      return JSON.parse(text);
    } catch {
      throw new ServiceUnavailableException("The course AI returned an answer that could not be read.");
    }
  }
}
