import { describe, expect, it } from "vitest";
import { skipToNextLesson } from "./lesson-nav";

describe("skipToNextLesson", () => {
  it("opens the next lesson and closes the current one", () => {
    expect([...skipToNextLesson(new Set([0]), 0, 3)]).toEqual([1]);
  });

  it("keeps other open lessons open", () => {
    expect([...skipToNextLesson(new Set([0, 2]), 0, 4)].sort()).toEqual([1, 2]);
  });

  it("does nothing on the last lesson", () => {
    expect([...skipToNextLesson(new Set([2]), 2, 3)]).toEqual([2]);
  });

  it("does not change the set it was given", () => {
    const open = new Set([0]);
    skipToNextLesson(open, 0, 3);
    expect([...open]).toEqual([0]);
  });
});
