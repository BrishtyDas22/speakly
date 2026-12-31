import { describe, expect, it } from "vitest";
import { betterSentence, usedInSentence, type VocabularyItem } from "./vocabulary-check";

describe("betterSentence", () => {
  it("puts the better words in place", () => {
    const item = { offset: 9, length: 3, sentenceStart: 4, sentence: "I did a mistake.", better: "made" };
    expect(betterSentence({ ...item, offset: 6 } as VocabularyItem)).toBe("I made a mistake.");
  });
});

describe("usedInSentence", () => {
  it("needs the word inside a sentence", () => {
    expect(usedInSentence("This is a huge problem", "huge")).toBe(true);
    expect(usedInSentence("huge", "huge")).toBe(false);
    expect(usedInSentence("This is a big problem", "huge")).toBe(false);
  });
});
