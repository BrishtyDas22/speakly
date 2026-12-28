import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { toAssessmentTurn } from "./http-assessment.client";

describe("toAssessmentTurn", () => {
  it("turns the service's objects into text and keeps the scores", () => {
    const turn = toAssessmentTurn({
      grammar: { score: 50 },
      relevance: { score: 63, label: "on topic" },
      wording: {
        has_request: true,
        request_average: 79.9,
        direct_commands: [{ text: "Send me the report.", suggestion: "Could you please send me the report?" }],
        informal_words: [{ text: "gonna", suggestion: "going to" }],
      },
      fluency_hints: { repeats: [{ phrase: "I go", times: 2 }], long_stretches: [{ words: 25 }] },
    });
    expect(turn.grammar?.score).toBe(50);
    expect(turn.relevance?.label).toBe("on topic");
    expect(turn.wording?.request_average).toBe(79.9);
    expect(turn.wording?.direct_commands).toEqual(["Send me the report. → Could you please send me the report?"]);
    expect(turn.wording?.informal_words).toEqual(["gonna → going to"]);
    expect(turn.fluency_hints).toEqual([
      'You said "I go" 2 times in a row.',
      "A stretch of 25 words had no pause or linking word.",
    ]);
  });

  it("gives no hints when the service finds none", () => {
    expect(toAssessmentTurn({ fluency_hints: { repeats: [], long_stretches: [] } }).fluency_hints).toEqual([]);
  });
});

const urlOf = (x: RequestInfo | URL): string => (typeof x === "string" ? x : x instanceof URL ? x.href : x.url);

describe("HttpAssessmentClient.assess", () => {
  const input = async () => {
    const wavPath = path.join(await mkdtemp(path.join(tmpdir(), "rp-")), "a.wav");
    await writeFile(wavPath, Buffer.from([1, 2, 3]));
    return { question: "q", hint: "h", listener: "manager" as const, browserTranscript: "hi", wavPath, seconds: 5 };
  };
  const reply = (body: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

  afterEach(() => jest.restoreAllMocks());

  it("asks for pronunciation and voice with the transcript and adds them to the turn", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    jest.spyOn(global, "fetch").mockImplementation((url, init) => {
      calls.push({ url: urlOf(url), headers: (init?.headers ?? {}) as Record<string, string> });
      if (urlOf(url).endsWith("/api/transcribe")) return reply({ text: "Hello there" });
      if (urlOf(url).endsWith("/api/turn"))
        return reply({ grammar: { score: 100 }, vocabulary: { variety_per_50: 40 } });
      return reply({ level: "ok", score: 80, voice: { label: "calm" } });
    });
    const { HttpAssessmentClient } = await import("./http-assessment.client.js");
    const out = await new HttpAssessmentClient().assess(await input());
    expect(calls.map((c) => c.url.split("/api/")[1])).toEqual(["transcribe", "turn", "speech"]);
    expect(calls[2].headers["X-Transcript"]).toBe("Hello%20there");
    expect(out.turn.speech?.score).toBe(80);
    expect(out.turn.vocabulary?.variety_per_50).toBe(40);
  });

  it("passes the pauses found in the audio on to the turn", async () => {
    const pauses = { measurable: true, long_pauses: 2, longest: 1.3, pause_seconds: 2.1 };
    jest.spyOn(global, "fetch").mockImplementation((url) => {
      if (urlOf(url).endsWith("/api/transcribe")) return reply({ text: "Hello there", pauses });
      if (urlOf(url).endsWith("/api/turn")) return reply({ grammar: { score: 90 } });
      return reply({ level: "ok", score: 80 });
    });
    const { HttpAssessmentClient } = await import("./http-assessment.client.js");
    const out = await new HttpAssessmentClient().assess(await input());
    expect(out.turn.pauses).toEqual(pauses);
  });

  it("passes the syllable count of the audio on to the turn", async () => {
    const pace = { syllables: 97, words_estimate: 67, speech_seconds: 23.8 };
    jest.spyOn(global, "fetch").mockImplementation((url) => {
      if (urlOf(url).endsWith("/api/transcribe")) return reply({ text: "Hello there", pace });
      if (urlOf(url).endsWith("/api/turn")) return reply({ grammar: { score: 90 } });
      return reply({ level: "ok", score: 80 });
    });
    const { HttpAssessmentClient } = await import("./http-assessment.client.js");
    const out = await new HttpAssessmentClient().assess(await input());
    expect(out.turn.pace).toEqual(pace);
  });

  it("still scores the answer when the pronunciation call fails", async () => {
    jest.spyOn(global, "fetch").mockImplementation((url) => {
      if (urlOf(url).endsWith("/api/transcribe")) return reply({ text: "Hello there" });
      if (urlOf(url).endsWith("/api/turn")) return reply({ grammar: { score: 90 } });
      return reply({ error: "down" }, 500);
    });
    const { HttpAssessmentClient } = await import("./http-assessment.client.js");
    const out = await new HttpAssessmentClient().assess(await input());
    expect(out.turn.grammar?.score).toBe(90);
    expect(out.turn.speech).toBeUndefined();
  });
});
