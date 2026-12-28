import { describe, expect, it } from "vitest";
import { AI_WORD_COUNT, wordsStatus } from "./words-status";

const TEN = "airport, passport, luggage, ticket, journey\ndestination\ndelay, reservation, souvenir, itinerary";

describe("wordsStatus", () => {
  it("is ready with exactly 10 words (commas and new lines both work)", () => {
    const s = wordsStatus(TEN);
    expect(s.ready).toBe(true);
    expect(s.words).toHaveLength(AI_WORD_COUNT);
  });

  it("asks for the missing words", () => {
    expect(wordsStatus("one, two").hint).toBe("Add 8 more words.");
    expect(wordsStatus("one, two, three, four, five, six, seven, eight, nine").hint).toBe("Add 1 more word.");
    expect(wordsStatus("").ready).toBe(false);
  });

  it("asks to remove extra words", () => {
    const s = wordsStatus(`${TEN}, visa, hotel`);
    expect(s.ready).toBe(false);
    expect(s.hint).toBe("Remove 2 words. It must be exactly 10.");
  });

  it("does not count a repeat twice, so 10 with a repeat is not ready", () => {
    const s = wordsStatus("a, b, c, d, e, f, g, h, i, A");
    expect(s.words).toHaveLength(9);
    expect(s.ready).toBe(false);
  });
});
