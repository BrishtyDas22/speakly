import { describe, expect, it } from "vitest";
import { deductions } from "./deductions";

const report = (more: object = {}) =>
  ({
    overall: 70,
    grammar: { average: 77 },
    relevance: { average: 100 },
    politeness: { average: null },
    corrections: [{ position: 1, said: "a", corrected: "b", lesson: { rule: "Plural nouns" } }],
    turns: [],
    ...more,
  }) as never;

describe("deductions", () => {
  it("gives the reason for each score below 100 and shares the weight of a missing one", () => {
    const out = deductions(report());
    expect(out.Grammar).toBe("23 points lost, mainly for the grammar mistakes below. Work on: plural nouns.");
    expect(out.Relevance).toBeUndefined();
    expect(out.Politeness).toBeUndefined();
    expect(out.Overall).toBe("30 points lost. Made from grammar 77 (50%) and relevance 100 (50%).");
  });

  it("names the questions that were not answered and a softer way to ask", () => {
    const out = deductions(
      report({
        relevance: { average: 60 },
        politeness: { average: 80 },
        directCommands: ["Send it. → Could you send it?"],
        turns: [{ position: 3, relevance: 10 }],
      }),
    );
    expect(out.Relevance).toContain("question 3 was not clearly answered");
    expect(out.Politeness).toContain("try “Could you send it?”");
  });
});
