import { relevanceOf, xpForSession } from "./speech-xp";

describe("xpForSession", () => {
  afterEach(() => {
    delete process.env.SPEECH_XP_PER_ANSWER;
    delete process.env.SPEECH_XP_FULL_SESSION;
    delete process.env.SPEECH_XP_MIN_RELEVANCE;
  });

  it("gives 20 per question and 50 for the full session", () => {
    expect(xpForSession({ questions: 10, relevance: 90 })).toBe(250);
    expect(xpForSession({ questions: 2, relevance: 90 })).toBe(90);
  });

  it("gives nothing when the recording is not about the topic", () => {
    expect(xpForSession({ questions: 10, relevance: 10 })).toBe(0);
    expect(xpForSession({ questions: 10, relevance: 39 })).toBe(0);
  });

  it("counts a recording right at the limit as on topic", () => {
    expect(xpForSession({ questions: 10, relevance: 40 })).toBe(250);
  });

  it("does not hold a missing relevance score against the learner", () => {
    expect(xpForSession({ questions: 10, relevance: null })).toBe(250);
  });

  it("takes the numbers from the settings", () => {
    process.env.SPEECH_XP_PER_ANSWER = "10";
    process.env.SPEECH_XP_FULL_SESSION = "5";
    process.env.SPEECH_XP_MIN_RELEVANCE = "70";
    expect(xpForSession({ questions: 4, relevance: 70 })).toBe(45);
    expect(xpForSession({ questions: 4, relevance: 69 })).toBe(0);
  });
});

describe("relevanceOf", () => {
  it("reads the relevance score", () => {
    expect(relevanceOf({ relevance: { score: 84, reason: "x" } })).toBe(84);
  });

  it.each([
    ["no relevance", {}],
    ["score is text", { relevance: { score: "84" } }],
    ["nothing", undefined],
    ["null", null],
  ])("gives null for %s", (_name, skills) => {
    expect(relevanceOf(skills)).toBeNull();
  });
});
