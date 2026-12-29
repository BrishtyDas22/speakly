import { Logger } from "@nestjs/common";
import { FreeLlmClient } from "./freellm-client";
import { GeminiClient, type JsonModel } from "./gemini-client";

/** FREELLM_ENVS (default "development") lists the APP_ENV values where FreeLLMAPI may be used. "production" never is. */
export function freeLlmAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  const appEnv = (env.APP_ENV ?? "").trim().toLowerCase();
  if (!appEnv || appEnv === "production") return false;
  const allowed = (env.FREELLM_ENVS ?? "development")
    .split(",")
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(appEnv);
}

/** Tries the AI providers in order. A provider that fails (down, busy, bad answer format) hands over to the next one. */
export class ProviderRouter implements JsonModel {
  private readonly log = new Logger("CourseAiProviders");

  constructor(private readonly providers: { name: string; model: JsonModel }[]) {}

  async generateJson(system: string, prompt: string, schema: Record<string, unknown>): Promise<unknown> {
    let last: unknown;
    for (const { name, model } of this.providers) {
      try {
        return await model.generateJson(system, prompt, schema);
      } catch (e) {
        last = e;
        // Only the provider name and the error kind: messages never carry a key or an address.
        this.log.warn(`${name} failed (${e instanceof Error ? e.name : "error"}), trying the next provider`);
      }
    }
    throw last;
  }
}

/**
 * LLM_PROVIDER_ORDER in apps/api/.env, for example "freellm,gemini". Default: "gemini" (nothing changes without it).
 * A provider in the list is used only when its key is set. Unknown names are ignored.
 * "freellm" is for the test phase only. It is used when APP_ENV is listed in FREELLM_ENVS (default "development",
 * for example "development,staging"). APP_ENV=production is always refused, because the router sends text to many
 * providers we do not know. Use test data only.
 * If nothing usable is listed, Gemini is used, so the feature fails with the same clear message as before.
 */
export function buildJsonModel(env: NodeJS.ProcessEnv = process.env): JsonModel {
  const order = (env.LLM_PROVIDER_ORDER ?? "gemini")
    .split(",")
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);
  const providers: { name: string; model: JsonModel }[] = [];
  for (const name of [...new Set(order)]) {
    if (name === "gemini") providers.push({ name, model: new GeminiClient() });
    else if (name === "freellm" && freeLlmAllowed(env) && FreeLlmClient.configured(env))
      providers.push({ name, model: new FreeLlmClient() });
  }
  if (providers.length === 0) return new GeminiClient();
  return providers.length === 1 ? providers[0].model : new ProviderRouter(providers);
}
