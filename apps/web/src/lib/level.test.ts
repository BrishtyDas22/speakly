import { describe, expect, it } from "vitest";
import { ieltsToCefr, ieltsToToefl, toeflToCefr } from "./level";

describe("ieltsToCefr", () => {
  it("maps band edges to the right CEFR level", () => {
    expect(ieltsToCefr(0)).toBe("A1");
    expect(ieltsToCefr(3)).toBe("A2");
    expect(ieltsToCefr(4)).toBe("B1");
    expect(ieltsToCefr(5.5)).toBe("B2");
    expect(ieltsToCefr(7)).toBe("C1");
    expect(ieltsToCefr(8.5)).toBe("C2");
  });

  it("stays on the lower level just below an edge", () => {
    expect(ieltsToCefr(5)).toBe("B1");
  });
});

describe("ieltsToToefl / toeflToCefr", () => {
  it("maps the top and bottom of the scale", () => {
    expect(ieltsToToefl(9)).toBe(6);
    expect(ieltsToToefl(2)).toBe(1);
    expect(toeflToCefr(6)).toBe("C2");
    expect(toeflToCefr(1)).toBe("A1");
  });
});
