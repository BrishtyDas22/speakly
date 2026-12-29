import { describe, expect, it } from "vitest";
import { diffWords } from "./word-diff";

const changed = (words: { text: string; changed: boolean }[]) => words.filter((w) => w.changed).map((w) => w.text);

describe("diffWords", () => {
  it("marks what was removed and what is new", () => {
    const diff = diffWords("Um, I I go to the park.", "I went to the park.");
    expect(changed(diff.said)).toEqual(["Um,", "I", "go"]);
    expect(changed(diff.better)).toEqual(["went"]);
  });

  it("marks nothing when only punctuation or capitals differ", () => {
    const diff = diffWords("we played games", "We played games.");
    expect(changed(diff.said)).toEqual([]);
    expect(changed(diff.better)).toEqual([]);
  });
});
