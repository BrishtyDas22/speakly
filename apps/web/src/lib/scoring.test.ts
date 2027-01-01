import { describe, expect, it } from "vitest";
import type { GrammarCheck, GrammarMistake } from "./grammar-check";
import { fluencyScore, grammarScore, reportScore, scaleOf, speechScores, vocabularyScore, wordLevel } from "./scoring";
import type { FluencyMeasures, Report } from "./types";
import type { VocabularyCheck } from "./vocabulary-check";

const plain = "I like my work. ".repeat(13); // 52 words, no sentence joins ideas
const grammar = (mistakes: number, text = plain): GrammarCheck => ({
  text,
  wordCount: 100,
  sentences: [
    { start: 0, said: "", corrected: "", mistakes: Array<GrammarMistake>(mistakes).fill({} as GrammarMistake) },
  ],
});

describe("scale", () => {
  it("reads CEFR from the score", () => {
    expect([0, 29, 30, 45, 60, 75, 90, 100].map((s) => scaleOf(s).cefr)).toEqual([
      "A1",
      "A1",
      "A2",
      "B1",
      "B2",
      "C1",
      "C2",
      "C2",
    ]);
  });
});

describe("grammar score", () => {
  it("is 70% accuracy and 30% variety", () => {
    expect(grammarScore(grammar(4))?.score).toBe(42); // accuracy 60, variety 0
    expect(grammarScore(grammar(0, "I left because it was late. I like tea."))?.score).toBe(100);
  });

  it("needs 50 words", () => {
    expect(grammarScore({ ...grammar(0), wordCount: 49 })).toBeNull();
  });
});

describe("vocabulary score", () => {
  const check: VocabularyCheck = { text: plain, wordCount: 52, aiChecked: true, repeated: [], items: [] };

  it("gives simple words only the accuracy part", () => {
    expect(vocabularyScore(check)?.score).toBe(60);
  });

  it("has no score when no model looked for wrong words", () => {
    expect(vocabularyScore({ ...check, aiChecked: false })).toBeNull();
  });

  it("finds the level of a word with an ending", () => {
    expect([wordLevel("works"), wordLevel("liked"), wordLevel("planning")].every(Boolean)).toBe(true);
    expect(wordLevel("zzzz")).toBeUndefined();
  });
});

describe("fluency score", () => {
  const measures = {
    wpm: 90,
    pauses: { total: 12, long_total: 5 },
    fillers: { total: 4 },
  } as unknown as FluencyMeasures;

  it("weighs speed, pauses and fillers", () => {
    expect(fluencyScore(measures, 90, 60)?.score).toBe(65);
    expect(fluencyScore(measures, 40, 60)).toBeNull();
  });
});

describe("overall speech score", () => {
  const report = (over: Partial<Report>) => ({ durationSec: 60, ...over }) as Report;

  it("needs a score in all four skills", () => {
    const three = [
      report({ grammar: grammar(0) }),
      report({ pronunciation: { score: 80 } as Report["pronunciation"] }),
    ];
    expect(speechScores(three).overall).toBeNull();
    expect(reportScore(three[1])?.skill).toBe("pronunciation");
  });
  it("keeps the other skills when one gets a new score", () => {
    const pronunciation = report({ pronunciation: { score: 80 } as Report["pronunciation"] });
    const scores = speechScores([report({ grammar: grammar(4) }), pronunciation, report({ grammar: grammar(0) })]);
    expect(scores.latest).toEqual({ grammar: 70, pronunciation: 80 });
  });

  it("takes Role Play into the skills and the level, and the assessment only when there is nothing else", () => {
    const old = report({ date: "2026-01-01", level: "B2", grammar: grammar(0) });
    const roleplay = [{ date: "2026-02-01", overall: 80, grammar: 50, pronunciation: null }];
    const scores = speechScores([old], { assessment: 20, roleplay });
    expect(scores.latest).toEqual({ grammar: 50 });
    expect(scores.level).toBe("C1");
    expect(speechScores([], { assessment: 20, roleplay: [] }).level).toBe("A1");
  });
});
