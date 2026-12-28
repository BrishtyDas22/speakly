import { describe, expect, it } from "vitest";
import { noteParagraphs } from "./notes-text";

describe("noteParagraphs", () => {
  it("splits on blank lines and trims each paragraph", () => {
    expect(noteParagraphs("  Use it for habits.\n\nExamples: I walk.  \n \n\nLast one.")).toEqual([
      "Use it for habits.",
      "Examples: I walk.",
      "Last one.",
    ]);
  });

  it("keeps a single line break inside a paragraph", () => {
    expect(noteParagraphs("Line one\nline two")).toEqual(["Line one\nline two"]);
  });

  it("returns nothing for empty or missing notes", () => {
    expect(noteParagraphs(undefined)).toEqual([]);
    expect(noteParagraphs("  \n\n ")).toEqual([]);
  });
});
