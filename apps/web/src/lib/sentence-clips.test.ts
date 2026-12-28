import { describe, expect, it } from "vitest";
import { sentenceOf, span, widen } from "./sentence-clips";

const sentences = [
  { sentence: "Umm, I found a bug.", attemptId: "a", start: 1, end: 3 },
  { sentence: "Uh, I told my team lead about.", attemptId: "a", start: 4, end: 6 },
];

describe("sentence clips", () => {
  it("finds the sentence a correction came from, ignoring fillers", () => {
    expect(sentenceOf(sentences, "I told my team lead about")?.start).toBe(4);
    expect(sentenceOf(sentences, "I found a bug. I told my team lead about.")).toMatchObject({ start: 1, end: 6 });
    expect(sentenceOf(sentences, "Something else entirely")).toBeNull();
  });

  it("stretches sentences to their neighbours so fillers are not cut off", () => {
    expect(widen(sentences).map((s) => [s.start, s.end])).toEqual([
      [0, 4],
      [3, 7.5],
    ]);
    expect(span([{ sentence: "No times." }])).toBeNull();
  });
});
