import { ServiceUnavailableException } from "@nestjs/common";
import { FreeLlmClient, extractJson, toJsonSchema } from "./freellm-client";

const SCHEMA = {
  type: "OBJECT",
  properties: { name: { type: "STRING" }, list: { type: "ARRAY", items: { type: "STRING" } } },
};
const KEY = "freellmapi-test-key-123";

const answer = (content: unknown, ok = true, status = 200) =>
  jest.spyOn(globalThis, "fetch").mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve({ choices: [{ message: { content } }] }),
  } as unknown as Response);

describe("FreeLlmClient", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.FREELLM_API_KEY = KEY;
    delete process.env.FREELLM_BASE_URL;
    delete process.env.FREELLM_MODEL;
  });
  afterEach(() => {
    jest.restoreAllMocks();
    process.env = { ...saved };
  });

  it("asks the OpenAI-style address with the unified key, the model 'auto' and JSON mode", async () => {
    const fetchMock = answer('{"name":"ok","list":[]}');
    await expect(new FreeLlmClient().generateJson("Be brief.", "Hello", SCHEMA)).resolves.toEqual({
      name: "ok",
      list: [],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:3001/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(init.body as string) as {
      model: string;
      messages: { role: string; content: string }[];
      response_format: { type: string };
    };
    expect(body.model).toBe("auto");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("Be brief.");
    expect(body.messages[0].content).toContain('"type":"object"'); // the schema is written into the instructions, lower case
    expect(body.messages[1]).toEqual({ role: "user", content: "Hello" });
  });

  it("uses the address and model from the settings and ignores a trailing slash", async () => {
    process.env.FREELLM_BASE_URL = "http://gateway.local:3001/v1/";
    process.env.FREELLM_MODEL = "auto:smart";
    const fetchMock = answer('{"a":1}');
    await new FreeLlmClient().generateJson("s", "p", SCHEMA);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://gateway.local:3001/v1/chat/completions");
    expect((JSON.parse(init.body as string) as { model: string }).model).toBe("auto:smart");
  });

  it("reads JSON that the model wrapped in fences or text", async () => {
    answer('Here you go:\n```json\n{"name":"fenced"}\n```');
    await expect(new FreeLlmClient().generateJson("s", "p", SCHEMA)).resolves.toEqual({ name: "fenced" });
  });

  it("says it is not set up when there is no key, without calling anything", async () => {
    delete process.env.FREELLM_API_KEY;
    const fetchMock = jest.spyOn(globalThis, "fetch");
    await expect(new FreeLlmClient().generateJson("s", "p", SCHEMA)).rejects.toThrow(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(FreeLlmClient.configured({})).toBe(false);
    expect(FreeLlmClient.configured({ FREELLM_API_KEY: " " })).toBe(false);
    expect(FreeLlmClient.configured({ FREELLM_API_KEY: "k" })).toBe(true);
  });

  it.each([
    ["an error status", () => answer("x", false, 429), "status 429"],
    ["an empty answer", () => answer(""), "empty answer"],
    ["an answer that is not JSON", () => answer("sorry, no"), "could not be read"],
    [
      "no answer at all",
      () => jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed")),
      "Is it running",
    ],
  ])("fails clearly on %s and never shows the key", async (_n, arrange, text) => {
    arrange();
    const error = await new FreeLlmClient().generateJson("s", "p", SCHEMA).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as Error).message).toContain(text);
    expect((error as Error).message).not.toContain(KEY);
  });
});

describe("toJsonSchema / extractJson", () => {
  it("turns Gemini's upper-case types into plain JSON Schema types, all the way down", () => {
    expect(toJsonSchema(SCHEMA)).toEqual({
      type: "object",
      properties: { name: { type: "string" }, list: { type: "array", items: { type: "string" } } },
    });
  });

  it("does not change a property that is simply called 'type'", () => {
    expect(toJsonSchema({ type: "OBJECT", properties: { type: { type: "STRING" } } })).toEqual({
      type: "object",
      properties: { type: { type: "string" } },
    });
  });

  it("finds the JSON object and refuses text without one", () => {
    expect(extractJson('  {"a":{"b":2}}  ')).toEqual({ a: { b: 2 } });
    expect(() => extractJson("no json here")).toThrow();
  });
});
