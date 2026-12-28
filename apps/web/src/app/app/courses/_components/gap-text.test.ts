import { describe, expect, it } from "vitest";
import { gapCount, parseGapText, scoreGaps, shuffled } from "./gap-text";

const text = "He [plays|play] football and she [likes|like|liking] tennis.";

describe("parseGapText", () => {
  it("splits the text into words and gaps, with the right answer first", () => {
    expect(parseGapText(text)).toEqual([
      { kind: "text", text: "He " },
      { kind: "gap", index: 0, options: ["plays", "play"], answer: "plays" },
      { kind: "text", text: " football and she " },
      { kind: "gap", index: 1, options: ["likes", "like", "liking"], answer: "likes" },
      { kind: "text", text: " tennis." },
    ]);
  });

  it("leaves brackets that are not gaps as plain text", () => {
    expect(parseGapText("A [note] and [one|] here.")).toEqual([{ kind: "text", text: "A [note] and [one|] here." }]);
    expect(parseGapText("Say [ |play] now.")).toEqual([{ kind: "text", text: "Say [ |play] now." }]);
    expect(gapCount("Say [plays| |play] now.")).toBe(0);
    expect(gapCount("No gaps.")).toBe(0);
    expect(gapCount(text)).toBe(2);
  });
});

describe("shuffled", () => {
  it("keeps every option and gives the same order each time", () => {
    const options = ["plays", "play", "playing"];
    expect([...shuffled(options, "l1-0")].sort()).toEqual([...options].sort());
    expect(shuffled(options, "l1-0")).toEqual(shuffled(options, "l1-0"));
    expect(options).toEqual(["plays", "play", "playing"]);
  });
});

describe("scoreGaps", () => {
  it("counts the correct answers and treats a missing answer as wrong", () => {
    const parts = parseGapText(text);
    expect(scoreGaps(parts, { 0: "plays", 1: "like" })).toEqual({ correct: 1, total: 2 });
    expect(scoreGaps(parts, { 0: "plays" })).toEqual({ correct: 1, total: 2 });
    expect(scoreGaps(parts, { 0: "plays", 1: "likes" })).toEqual({ correct: 2, total: 2 });
  });
});
