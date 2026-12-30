import { describe, expect, it } from "vitest";
import { saidIt } from "./spoken-blank";

describe("saidIt", () => {
  const sentence = "I have worked here ___ six months.";

  it("accepts the word alone or in its place", () => {
    expect(saidIt("For.", sentence, "for")).toBe(true);
    expect(saidIt("I have worked here for six months", sentence, "for")).toBe(true);
  });

  it("rejects the wrong word, and the right word in the wrong place", () => {
    expect(saidIt("I have worked here since six months", sentence, "for")).toBe(false);
    expect(saidIt("for I have worked here six months", sentence, "for")).toBe(false);
    expect(saidIt("", sentence, "for")).toBe(false);
  });

  it("works when the blank starts or ends the sentence", () => {
    expect(saidIt("She goes to school", "___ goes to school.", "She")).toBe(true);
    expect(saidIt("I am good at it", "I am good at ___.", "it")).toBe(true);
  });
});
