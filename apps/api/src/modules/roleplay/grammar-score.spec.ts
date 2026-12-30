import { grammarMark } from "./grammar-score";

const turn = (said: string, mistakes: number, relevance: number) => ({
  grammar: { sentences: [{ said, corrected: said, edits: Array(mistakes).fill({}) }] },
  relevance: { score: relevance },
});
const words = (n: number) => Array(n).fill("word").join(" ");

describe("grammarMark", () => {
  it("takes off points by how often mistakes happen", () => {
    expect(grammarMark(turn(words(100), 2, 100))?.score).toBe(90);
    expect(grammarMark(turn(words(20), 1, 100))?.score).toBe(75);
  });

  it("gives little for a short or off-topic answer without mistakes", () => {
    expect(grammarMark(turn("What about you?", 0, 10))).toEqual({ score: 8, offTopic: true, short: true });
    expect(grammarMark(turn(words(12), 0, 0))?.score).toBe(0);
  });

  it("keeps full marks for a correct answer on topic", () => {
    expect(grammarMark(turn(words(8), 0, 50))).toEqual({ score: 100, offTopic: false, short: false });
  });

  it("leaves the service's score alone when there are no sentences", () => {
    expect(grammarMark({ grammar: { score: 80 } })).toBeNull();
  });
});
