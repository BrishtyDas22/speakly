import { ServiceUnavailableException } from "@nestjs/common";
import { FreeLlmClient } from "./freellm-client";
import { GeminiClient, type JsonModel } from "./gemini-client";
import { ProviderRouter, buildJsonModel, freeLlmAllowed } from "./provider-router";

const ok = (value: unknown): JsonModel => ({ generateJson: jest.fn().mockResolvedValue(value) });
const broken = (): JsonModel => ({
  generateJson: jest.fn().mockRejectedValue(new ServiceUnavailableException("down")),
});

describe("ProviderRouter", () => {
  it("uses the first provider when it works and does not call the others", async () => {
    const secondCall = jest.fn();
    const router = new ProviderRouter([
      { name: "freellm", model: ok("first") },
      { name: "gemini", model: { generateJson: secondCall } },
    ]);
    await expect(router.generateJson("s", "p", {})).resolves.toBe("first");
    expect(secondCall).not.toHaveBeenCalled();
  });

  it("hands over to the next provider when one fails", async () => {
    const router = new ProviderRouter([
      { name: "freellm", model: broken() },
      { name: "gemini", model: ok("from gemini") },
    ]);
    await expect(router.generateJson("s", "p", {})).resolves.toBe("from gemini");
  });

  it("throws the last error when every provider fails", async () => {
    const router = new ProviderRouter([
      { name: "freellm", model: broken() },
      { name: "gemini", model: broken() },
    ]);
    await expect(router.generateJson("s", "p", {})).rejects.toThrow(ServiceUnavailableException);
  });
});

describe("freeLlmAllowed (FREELLM_ENVS)", () => {
  it("allows development by default and nothing else", () => {
    expect(freeLlmAllowed({ APP_ENV: "development" })).toBe(true);
    expect(freeLlmAllowed({ APP_ENV: "staging" })).toBe(false);
    expect(freeLlmAllowed({})).toBe(false);
    expect(freeLlmAllowed({ APP_ENV: "" })).toBe(false);
  });

  it("allows the environments the team lists, ignoring case and spaces", () => {
    const env = { FREELLM_ENVS: " Development , STAGING " };
    expect(freeLlmAllowed({ ...env, APP_ENV: "staging" })).toBe(true);
    expect(freeLlmAllowed({ ...env, APP_ENV: "development" })).toBe(true);
    expect(freeLlmAllowed({ ...env, APP_ENV: "qa" })).toBe(false);
  });

  it("never allows production, even when it is listed", () => {
    expect(freeLlmAllowed({ APP_ENV: "production", FREELLM_ENVS: "production,development" })).toBe(false);
  });

  it("an empty list allows nothing", () => {
    expect(freeLlmAllowed({ APP_ENV: "development", FREELLM_ENVS: "" })).toBe(false);
    expect(freeLlmAllowed({ APP_ENV: "development", FREELLM_ENVS: " , " })).toBe(false);
  });
});

describe("buildJsonModel (LLM_PROVIDER_ORDER)", () => {
  const dev = { APP_ENV: "development" };

  it("uses FreeLLMAPI on staging when the team lists it, but never on production", () => {
    const env = { LLM_PROVIDER_ORDER: "freellm", FREELLM_API_KEY: "k", FREELLM_ENVS: "development,staging,production" };
    expect(buildJsonModel({ ...env, APP_ENV: "staging" })).toBeInstanceOf(FreeLlmClient);
    expect(buildJsonModel({ ...env, APP_ENV: "production" })).toBeInstanceOf(GeminiClient);
  });

  it.each([undefined, "", "production", "staging"])(
    "never uses FreeLLMAPI when APP_ENV is %p, even with a key",
    (appEnv) => {
      const env = { LLM_PROVIDER_ORDER: "freellm,gemini", FREELLM_API_KEY: "k", APP_ENV: appEnv };
      expect(buildJsonModel(env)).toBeInstanceOf(GeminiClient);
      expect(buildJsonModel({ ...env, LLM_PROVIDER_ORDER: "freellm" })).toBeInstanceOf(GeminiClient);
    },
  );

  it("is Gemini alone when nothing is set, so nothing changes for existing setups", () => {
    expect(buildJsonModel({})).toBeInstanceOf(GeminiClient);
    expect(buildJsonModel({ LLM_PROVIDER_ORDER: "gemini" })).toBeInstanceOf(GeminiClient);
  });

  it("is FreeLLMAPI alone when it is the only one listed and has a key", () => {
    expect(buildJsonModel({ ...dev, LLM_PROVIDER_ORDER: "freellm", FREELLM_API_KEY: "k" })).toBeInstanceOf(
      FreeLlmClient,
    );
  });

  it("tries FreeLLMAPI first and Gemini second for 'freellm,gemini'", () => {
    expect(buildJsonModel({ ...dev, LLM_PROVIDER_ORDER: "freellm,gemini", FREELLM_API_KEY: "k" })).toBeInstanceOf(
      ProviderRouter,
    );
  });

  it("skips FreeLLMAPI without a key and falls back to Gemini", () => {
    expect(buildJsonModel({ ...dev, LLM_PROVIDER_ORDER: "freellm,gemini" })).toBeInstanceOf(GeminiClient);
    expect(buildJsonModel({ ...dev, LLM_PROVIDER_ORDER: "freellm" })).toBeInstanceOf(GeminiClient);
  });

  it("ignores unknown names, spaces, capitals and repeats", () => {
    expect(buildJsonModel({ LLM_PROVIDER_ORDER: " Gemini , gemini, banana " })).toBeInstanceOf(GeminiClient);
    expect(buildJsonModel({ LLM_PROVIDER_ORDER: "" })).toBeInstanceOf(GeminiClient);
  });
});
