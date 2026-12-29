import { describe, expect, it } from "vitest";
import { isCorrect } from "@/components/word-practice";

describe("isCorrect", () => {
  it("needs every part to be right", () => {
    expect(isCorrect([{ ok: true }, { ok: true }])).toBe(true);
    expect(isCorrect([{ ok: true }, { ok: false }])).toBe(false);
    expect(isCorrect([])).toBeNull();
  });
});
