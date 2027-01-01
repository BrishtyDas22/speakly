import {
  asksToEnd,
  chooseTopic,
  chooseTopics,
  classifyCheckpoint,
  isEndNo,
  isEndYes,
  localDecision,
  stageFor,
  typeFor,
} from "./flow";

describe("flow", () => {
  it("5 questions = 2 warm-up, 2 explanation, 1 ending", () => {
    const stages = [1, 2, 3, 4, 5].map((p) => stageFor(p, 5));
    expect(stages).toEqual(["warm_up", "warm_up", "explanation", "explanation", "ending"]);
    expect(stages.map(typeFor)).toEqual(["short", "short", "explain", "explain", "short"]);
  });

  it("questions after the 5th are bonus ('extra') questions without the depth rule", () => {
    expect([6, 7, 12].map((p) => stageFor(p, 5))).toEqual(["extra", "extra", "extra"]);
    expect(typeFor("extra")).toBe("short");
  });

  const base = {
    type: "explain" as const,
    durationS: 30,
    minSeconds: 25,
    minWords: 55,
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
  it("lets a fast speaker pass: 21 s but 70 words (the case from a real session)", () => {
    const fast = { ...base, durationS: 21.3, transcript: "word ".repeat(70) };
    const r = localDecision(fast);
    expect(r.durationOk).toBe(true);
    expect(r.decision).toBe("next");
  });
  it("still nudges 15 s with 20 words (neither time nor words reached)", () => {
    const r = localDecision({ ...base, durationS: 15, transcript: "word ".repeat(20) });
    expect(r.durationOk).toBe(false);
    expect(r.decision).toBe("nudge");
  });
  it("keeps the time route for a slow speaker: 30 s with 25 words passes", () => {
    expect(localDecision({ ...base, durationS: 30, transcript: "word ".repeat(25) }).decision).toBe("next");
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

describe("chooseTopics", () => {
  const topics = ["a", "b", "c", "d"].map((id) => ({ id }));
  it("gives different topics, unused ones first", () => {
    const chosen = chooseTopics(topics, new Set(["a"]), 1, 3);
    expect(chosen.map((c) => c.seed.id).sort()).toEqual(["b", "c", "d"]);
    expect(chosen.every((c) => c.cycle === 1)).toBe(true);
  });
  it("fills from the next cycle when the unused ones run out", () => {
    const chosen = chooseTopics(topics, new Set(["a", "b", "c"]), 2, 3);
    expect(chosen[0]).toEqual({ seed: { id: "d" }, cycle: 2 });
    expect(new Set(chosen.map((c) => c.seed.id)).size).toBe(3);
    expect(chosen.slice(1).every((c) => c.cycle === 3)).toBe(true);
  });
  it("never gives more topics than there are", () => {
    expect(chooseTopics(topics, new Set(), 1, 6)).toHaveLength(4);
  });
});

describe("classifyCheckpoint", () => {
  it.each([
    ["yes", "continue"],
    ["Yes, let's continue!", "continue"],
    ["I want to keep going", "continue"],
    ["sure, one more", "continue"],
    ["no, I don't want to stop", "continue"],
    ["I do not want to end yet, more please", "continue"],
    ["I'm not done yet", "continue"],
    ["I am not finished", "continue"],
    ["I'm not done, more please", "continue"],
    ["not enough, more", "continue"],
    ["end", "end"],
    ["No thanks, I'm done", "end"],
    ["let's stop here", "end"],
    ["yes, let's stop", "end"],
    ["that's all", "end"],
    ["", "unclear"],
    ["hmm", "unclear"],
    ["banana", "unclear"],
  ])("%s -> %s", (said, expected) => {
    expect(classifyCheckpoint(said)).toBe(expected);
  });
});

describe("asksToEnd: leaving by voice", () => {
  it.each([
    "Uh, I want to end the chat, thank you.",
    "It was a horrible deal. Thank you. And please, uh, let's stop here for now. Thank you very much for conversing with me.",
    "Can we end this conversation?",
    "End chat.",
    "Stop here.",
    "I want to finish now.",
    "Please stop here for now.",
    "I’m done.",
    "Stop.",
  ])("ends on %s", (said) => expect(asksToEnd(said)).toBe(true));

  it.each([
    "We had to stop the release because of the bug.",
    "The app should end the session after ten minutes.",
    "I don't want to end the chat.",
    "No, let's not stop.",
    "I tested it and fixed it. That's all.",
    "I want to finish the report before lunch.",
    "The sign said stop. So I waited.",
  ])("does not end on %s", (said) => expect(asksToEnd(said)).toBe(false));
});

describe("asking before ending by voice", () => {
  it.each([
    "Yes.",
    "Yeah, please.",
    "Um, yes, end the chat.",
    "I want to end it.",
    "Yes, I'm done.",
    "Okay.",
    "Of course.",
  ])("takes %s as yes", (said) => expect(isEndYes(said)).toBe(true));

  it.each([
    "Yes, I'm done with the report.",
    "Yes, I finished the task yesterday.",
    "Okay, let's continue.",
    "No.",
    "",
  ])("does not take %s as yes", (said) => expect(isEndYes(said)).toBe(false));

  it.each(["No.", "No, let's continue.", "Not yet.", "No, I don't."])("takes %s as no", (said) =>
    expect(isEndNo(said)).toBe(true),
  );

  it("takes a real answer as neither", () => {
    expect(isEndNo("No, the report is still waiting for review.")).toBe(false);
  });
});
