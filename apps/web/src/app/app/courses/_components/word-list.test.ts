import { describe, expect, it } from "vitest";
import { MAX_WORDS, parseWords } from "./word-list";

describe("parseWords", () => {
  it("accepts one word per line or separated by commas", () => {
    expect(parseWords("airport\npassport, luggage ,\n\nticket")).toEqual(["airport", "passport", "luggage", "ticket"]);
  });

  it("keeps a word once, ignoring capital letters, and keeps the first spelling", () => {
    expect(parseWords("Ticket, ticket, TICKET, bill")).toEqual(["Ticket", "bill"]);
  });

  it("keeps a phrase together", () => {
    expect(parseWords("take off\nlook after")).toEqual(["take off", "look after"]);
  });

  it("returns nothing for empty input and returns every word, so the caller can warn about the limit", () => {
    expect(parseWords(" \n , ")).toEqual([]);
    const many = Array.from({ length: MAX_WORDS + 5 }, (_, i) => `word${i}`).join("\n");
    expect(parseWords(many)).toHaveLength(MAX_WORDS + 5);
  });
});
