import { describe, expect, it } from "vitest";
import { markMistakes, saidSentence, type GrammarMistake } from "./grammar-check";

const mistake = { length: 2, said: "go" } as GrammarMistake;

describe("markMistakes", () => {
  it("cuts the text around each mistake", () => {
    const parts = markMistakes("He go home.", [{ ...mistake, at: 3 }]);
    expect(parts.map((p) => [p.text, !!p.mistake])).toEqual([
      ["He ", false],
      ["go", true],
      [" home.", false],
    ]);
  });
});

describe("saidSentence", () => {
  it("ignores capitals, punctuation and digits", () => {
    expect(saidSentence("i have 2 brothers", "I have two brothers.")).toBe(true);
  });
  it("needs every word as it is", () => {
    expect(saidSentence("He go to school", "He goes to school.")).toBe(false);
    expect(saidSentence("", "He goes.")).toBe(false);
  });
});
