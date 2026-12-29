import { afterEach, describe, expect, it, vi } from "vitest";
import { coachRequest, missingAnswers, savedCoaching, watchCoaching, type CoachState } from "./coach";
import type { Report } from "./types";

afterEach(() => vi.unstubAllGlobals());

const report = (id: string) =>
  ({
    id,
    timedWords: [
      { word: "I", start: 0, end: 0.3 },
      { word: "like", start: 0.4, end: 0.7 },
      { word: "tea.", start: 0.8, end: 1.1 },
      { word: "Daily", start: 1.2, end: 1.5 },
    ],
    questions: [{ question: "What do you like?" }],
    fluency: { details: { fillers: [] }, feedback: { cefr: "B1" } },
  }) as unknown as Report;

const finished = (id: string, pollMs = 1) =>
  new Promise<CoachState>((resolve) => {
    watchCoaching(report(id), (s) => s.status !== "running" && resolve(s), pollMs);
  });

describe("coaching", () => {
  it("ignores coaching saved by an older version", () => {
    const old = { ...report("r9"), coaching: { tips: [], answers: [{ question: "q", sample: "x" }] } };
    expect(savedCoaching(old as unknown as Report)).toBeNull();
  });

  it("finds the questions without an answer", () => {
    expect(missingAnswers([true, false, false])).toEqual({ numbers: [2, 3], all: false });
    expect(missingAnswers([false, false])).toEqual({ numbers: [1, 2], all: true });
    expect(missingAnswers([true])).toEqual({ numbers: [], all: false });
    expect(missingAnswers(null)).toEqual({ numbers: [], all: false }); // not checked: never block
  });

  it("sends the transcript, questions and measures", () => {
    expect(coachRequest(report("r0"))).toEqual({
      transcript: "I like tea.\nDaily",
      questions: ["What do you like?"],
      level: "B1",
      details: { fillers: [] },
    });
  });

  it("fails with a message when the coach is off", async () => {
    vi.stubGlobal("fetch", (url: string) =>
      Promise.resolve(
        url.endsWith("/coach")
          ? Response.json({ jobId: "j" })
          : Response.json({ status: "failed", tips: null, answers: null, error: "The coach is not available." }),
      ),
    );
    expect(await finished("r1")).toMatchObject({ status: "failed", error: "The coach is not available.", tips: null });
  });

  it("fails when the server cannot be reached, and Retry asks again", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect((await finished("r2")).status).toBe("failed");

    const answers = [{ question: "q", answered: false, said: "", better: "", add: [] }];
    vi.stubGlobal("fetch", (url: string) =>
      Promise.resolve(
        url.endsWith("/coach")
          ? Response.json({ jobId: "j" })
          : Response.json({ status: "done", tips: [], answers, error: null }),
      ),
    );
    expect(await finished("r2")).toMatchObject({ status: "done", answers });
  });
});
