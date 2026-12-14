import { Injectable, Logger } from "@nestjs/common";
import { roleplayConfig } from "./roleplay.config";
import type { EngineNextResult, EngineStartResult } from "./roleplay.types";

/** The engine could not be used (down, too slow, or it answered with an error). The caller falls back. */
export class EngineUnavailableError extends Error {}

/**
 * HTTP client for the Conversation Engine (FastAPI). Only the backend calls it, with the service key.
 * One retry on a network error or a 5xx; a 4xx means our request is wrong, so it is not retried.
 */
@Injectable()
export class EngineClient {
  private readonly log = new Logger("EngineClient");

  start(body: unknown): Promise<EngineStartResult> {
    return this.post<EngineStartResult>("start", body);
  }

  next(body: unknown): Promise<EngineNextResult> {
    return this.post<EngineNextResult>("next-question", body);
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
