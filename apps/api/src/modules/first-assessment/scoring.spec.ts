import { type Answer, fluencyOf, grammarOf, levelOf, reasons, speedScore, summarise, vocabularyLevel } from "./scoring";

const answer = (o: Partial<Answer> = {}): Answer => ({
  text: "I work in a team and we build apps",
  words: 70,
  duration: 40,
  speakingSeconds: 30,
  wpm: 140,
  pauses: 1,
  fillers: 1,
  mistakes: 0,
  corrections: [],
  ...o,
});

describe("first assessment scoring", () => {
  it("gives full speed marks from 110 to 160 words a minute", () => {
    expect(speedScore(130)).toBe(100);
    expect(speedScore(60)).toBeLessThan(50);
    expect(speedScore(220)).toBeLessThan(40);
  });

  it("drops fluency for pauses and filler words", () => {
    expect(fluencyOf(130, 0, 0)).toBe(100);
    expect(fluencyOf(130, 6, 6)).toBeLessThan(fluencyOf(130, 1, 1));
  });

  it("scores grammar by mistakes per 100 words", () => {
    expect(grammarOf(0, 100)).toBe(100);
    expect(grammarOf(12, 100)).toBe(0);
    expect(grammarOf(1, 0)).toBe(0);
  });

  it("maps the overall score to a level", () => {
    expect([levelOf(29), levelOf(30), levelOf(50), levelOf(68), levelOf(82)]).toEqual(["A1", "A2", "B1", "B2", "B2+"]);
  });

  it("rates rarer words higher and ignores words it does not know", () => {
    const order = ["A1", "A2", "B1", "B2", "C1", "C2"];
    const simple = vocabularyLevel("i go to the work and i see my people and we do the work");
    const rich = vocabularyLevel("colleagues negotiate deadlines, allocate workload and escalate unresolved defects");
    expect(order.indexOf(rich)).toBeGreaterThan(order.indexOf(simple));
    expect(vocabularyLevel("zzxq qqzz")).toBe("A1");
  });

  it("adds up four answers and says when there was too little speech", () => {
    const s = summarise([answer(), answer(), answer(), answer({ mistakes: 3 })]);
    expect(s).toMatchObject({ words: 280, seconds: 160, wpm: 140, sure: true });
    expect(s.grammar).toBeLessThan(100);
    expect(summarise([answer({ words: 10 })]).sure).toBe(false);
    expect(reasons(s).map((r) => r.area)).toEqual(["Fluency", "Grammar", "Vocabulary"]);
  });
});
