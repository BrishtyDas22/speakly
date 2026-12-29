import { describe, expect, it } from "vitest";
import { easySpelling } from "./easy-spelling";

describe("easySpelling", () => {
  it("writes IPA with ordinary letters, one part per vowel", () => {
    expect(easySpelling("k ɐ n t ɪ n j u")).toBe("kuhn-tin-yoo");
    expect(easySpelling("θ ɪ ŋ k")).toBe("thingk");
    expect(easySpelling("w ɔ ɾ ɚ")).toBe("waw-ter");
    expect(easySpelling("")).toBe("");
  });
});
