import { describe, expect, it } from "vitest";
import { fillerReport, retryProblem, splitFillers } from "./filler-words";

const turn = (position: number, answer: string) => ({ position, question: "q", answer });

describe("fillerReport", () => {
  it("counts each filler word and groups long spellings", () => {
    const f = fillerReport([turn(1, "Um, I was, uh, late. Ummm, sorry."), turn(2, "My umbrella, ahead.")]);
    expect(f.words).toEqual([
      { word: "um", count: 2 },
      { word: "uh", count: 1 },
    ]);
    expect(f.total).toBe(3);
    expect(f.answers.map((a) => a.position)).toEqual([1]);
    expect(f.tips[0]).toContain("2 of 3 came at the start");
  });

  it("keeps the audio count when the text has fewer", () => {
    const f = fillerReport([turn(1, "I was, uh, late.")], 3);
    expect(f).toMatchObject({ total: 3, unlisted: 2 });
  });

  it("is empty without fillers", () => {
    expect(fillerReport([turn(1, "I was late.")])).toMatchObject({ total: 0, words: [], tips: [] });
  });

  it("splits an answer around its fillers", () => {
    expect(splitFillers("I was, uh, late.")).toEqual(["I was, ", "uh", ", late."]);
  });
});

describe("retryProblem", () => {
  const question = "How are things going with your current projects this week?";
  const answer =
    "Um, this week is really busy for me, and we have two deadlines on Friday. The payment feature is almost finished and my teammate is checking it.";

  it("does not count a few words as the answer said again", () => {
    expect(retryProblem("this mic is really busy for me", answer, question)).toMatch(/too short to compare: 7 words/);
  });

  it("does not count talk about something else", () => {
    const other =
      "I love football and my favourite team won the final last night, so we celebrated with friends in the city.";
    expect(retryProblem(other, answer, question)).toMatch(/different topic/);
  });

  it("counts the same answer said in other words", () => {
    const again =
      "This week is busy because of a Friday deadline. The payment feature is nearly done and a teammate checks it.";
    expect(retryProblem(again, answer, question)).toBeNull();
  });
});
