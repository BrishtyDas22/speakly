import { describe, expect, it } from "vitest";
import type { TimedWord } from "@/lib/types";
import { groupIntoLines } from "./timed-transcript";

/** Build a word list from [word, start, end] triples. */
function words(...triples: [string, number, number][]): TimedWord[] {
  return triples.map(([word, start, end]) => ({ word, start, end, prob: 0.9 }));
}

describe("groupIntoLines", () => {
  it("starts a new line after a gap of more than 0.7 s", () => {
    const lines = groupIntoLines(
      words(
        ["Hello", 0.0, 0.4],
        ["there", 0.45, 0.8],
        // gap of 1.0 s (1.8 -> 2.8) is over 0.7 s, so this starts a new line
        ["again", 2.8, 3.1],
        ["friend", 3.15, 3.5],
      ),
    );

    expect(lines).toEqual([
      { start: 0, text: "Hello there" },
      { start: 2.8, text: "again friend" },
    ]);
  });

  it("keeps words on the same line when the gap is 0.7 s or less", () => {
    const lines = groupIntoLines(
      words(
        ["one", 0.0, 0.4],
        // gap of 0.6 s stays on the same line
        ["two", 1.0, 1.3],
        ["three", 1.35, 1.7],
      ),
    );

    expect(lines).toEqual([{ start: 0, text: "one two three" }]);
  });

  it("starts a new line after a word ending in . ? or !", () => {
    const lines = groupIntoLines(
      words(
        ["Yes", 0.0, 0.3],
        ["indeed", 0.35, 0.7],
        ["Really.", 0.75, 1.1],
        ["Why", 1.15, 1.4],
        ["not", 1.45, 1.7],
        ["Sure!", 1.75, 2.1],
        ["Done", 2.15, 2.4],
      ),
    );

    // A word ending in . ? or ! is the last word of its line, and the next word opens a new line.
    expect(lines).toEqual([
      { start: 0, text: "Yes indeed Really." },
      { start: 1.15, text: "Why not Sure!" },
      { start: 2.15, text: "Done" },
    ]);
  });

  it("returns one line per sentence-ending word", () => {
    const lines = groupIntoLines(
      words(["Fine.", 0.0, 0.4], ["Good.", 0.45, 0.8], ["Great?", 0.85, 1.2], ["Nice!", 1.25, 1.6]),
    );

    expect(lines.map((l) => l.text)).toEqual(["Fine.", "Good.", "Great?", "Nice!"]);
  });

  it("ends a line with the punctuated word, never starts one with it", () => {
    const lines = groupIntoLines(
      words(
        ["Hello", 0.0, 0.4],
        ["world.", 0.45, 0.9],
        ["Next", 0.95, 1.3],
        ["one?", 1.35, 1.7],
        ["Third", 1.75, 2.1],
        ["line!", 2.15, 2.5],
      ),
    );

    // Every punctuated word closes its line; the word after it starts the next one.
    for (const line of lines) {
      const parts = line.text.split(" ");
      const last = parts[parts.length - 1];
      expect(/[.?!]$/.test(last), line.text).toBe(true);
    }
    expect(lines.map((l) => l.text)).toEqual(["Hello world.", "Next one?", "Third line!"]);
  });

  it("returns an empty list when there are no words", () => {
    expect(groupIntoLines([])).toEqual([]);
  });
});
