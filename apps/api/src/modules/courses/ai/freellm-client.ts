import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { JsonModel } from "./gemini-client";

// One timeout per call. The router (provider-router.ts) may try Gemini after this one, and the service tries
// twice: (15 s + 2 x 20 s) x 2 = 110 s at worst, under the 120 s web proxy limit.
const CALL_TIMEOUT_MS = 15_000;

/** The schema the Gemini client sends uses upper-case types ("OBJECT"). Other models expect plain JSON Schema. */
export function toJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      key === "type" && typeof value === "string" ? value.toLowerCase() : toJsonSchema(value),
    ]),
  );
}

/** Models sometimes wrap the JSON in ```json fences or add a sentence around it. */
export function extractJson(raw: string): unknown {
  const text = raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("no JSON object found");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * FreeLLMAPI (https://github.com/tashfeenahmed/freellmapi) or any other OpenAI-compatible endpoint, over plain HTTPS.
 * It is a router you run yourself: it holds the free-tier keys of many AI providers and shows one address and one key.
 * Settings come from apps/api/.env: FREELLM_BASE_URL (default http://localhost:3001/v1), FREELLM_API_KEY (the unified key
 * from its dashboard) and FREELLM_MODEL (default "auto", the router picks). The key is only sent to that address,
 * in the Authorization header, and is never logged or returned.
 */
@Injectable()
export class FreeLlmClient implements JsonModel {
  /** True when a key is set, so the router can skip this provider without error. */
  static configured(env: NodeJS.ProcessEnv = process.env): boolean {
    return !!env.FREELLM_API_KEY?.trim();
  }

  async generateJson(system: string, prompt: string, schema: Record<string, unknown>): Promise<unknown> {
    const key = process.env.FREELLM_API_KEY?.trim();
    if (!key) throw new ServiceUnavailableException("FreeLLMAPI is not set up (FREELLM_API_KEY is missing).");
    const base = (process.env.FREELLM_BASE_URL?.trim() || "http://localhost:3001/v1").replace(/\/+$/, "");
    const model = process.env.FREELLM_MODEL?.trim() || "auto";

    // JSON mode only promises "some JSON", so the schema is also written into the instructions.
    const instructions = `${system}\n\nReturn only one JSON object that matches this JSON Schema:\n${JSON.stringify(toJsonSchema(schema))}`;
    let res: Response;
    try {
      res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: instructions },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.4,
        }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
    } catch {
      throw new ServiceUnavailableException("FreeLLMAPI did not answer in time. Is it running?");
    }
    if (!res.ok) throw new ServiceUnavailableException(`FreeLLMAPI is unavailable right now (status ${res.status}).`);

    const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new ServiceUnavailableException("FreeLLMAPI returned an empty answer.");
    try {
      return extractJson(text);
    } catch {
      throw new ServiceUnavailableException("FreeLLMAPI returned an answer that could not be read.");
    }
  }
}
