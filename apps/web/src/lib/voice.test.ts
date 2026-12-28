import { describe, expect, it } from "vitest";
import { estimateSpeakMs, splitSentences } from "./voice";

describe("splitSentences", () => {
  it("speaks each sentence alone so Chrome does not cut a long question", () => {
    expect(splitSentences("Nice! Which part matters most to you, and why? Take your time.")).toEqual([
      "Nice!",
      "Which part matters most to you, and why?",
      "Take your time.",
    ]);
  });
  it("keeps text without end punctuation", () => {
    expect(splitSentences("  Tell me more  ")).toEqual(["Tell me more"]);
  });
  it("returns nothing for empty text", () => {
    expect(splitSentences("   ")).toEqual([]);
  });
});

describe("estimateSpeakMs", () => {
  it("grows with the number of words", () => {
    expect(estimateSpeakMs("one two three")).toBeLessThan(estimateSpeakMs("one two three four five six seven"));
  });
});
