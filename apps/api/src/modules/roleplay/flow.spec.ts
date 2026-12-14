import { chooseTopic, localDecision, stageFor, typeFor } from "./flow";

describe("flow", () => {
  it("5 questions = 2 warm-up, 2 explanation, 1 ending", () => {
    const stages = [1, 2, 3, 4, 5].map((p) => stageFor(p, 5));
    expect(stages).toEqual(["warm_up", "warm_up", "explanation", "explanation", "ending"]);
    expect(stages.map(typeFor)).toEqual(["short", "short", "explain", "explain", "short"]);
  });

  const base = {
    type: "explain" as const,
    durationS: 30,
    minSeconds: 25,
    transcript: "word ".repeat(25),
    nudgesUsed: 0,
    maxNudges: 2,
    isLastTurn: false,
    nextPosition: 4,
    totalTurns: 5,
    warmUpTurns: 2,
  };

  it("accepts a deep enough explain answer", () => {
    expect(localDecision(base).decision).toBe("next");
  });
  it("nudges a short explain answer, then forces it through after 2 nudges", () => {
    const shortAnswer = { ...base, durationS: 5, transcript: "yes I think so" };
    expect(localDecision(shortAnswer).decision).toBe("nudge");
    expect(localDecision({ ...shortAnswer, nudgesUsed: 2 }).decision).toBe("next");
  });
  it("completes on the last turn", () => {
    expect(localDecision({ ...base, isLastTurn: true }).decision).toBe("complete");
  });
});

describe("chooseTopic", () => {
  const topics = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("never repeats inside a cycle", () => {
    const chosen = chooseTopic(topics, new Set(["a", "b"]), 1);
    expect(chosen).toEqual({ seed: { id: "c" }, cycle: 1 });
  });
  it("starts a new cycle when every topic was used", () => {
    expect(chooseTopic(topics, new Set(["a", "b", "c"]), 1).cycle).toBe(2);
  });
});
