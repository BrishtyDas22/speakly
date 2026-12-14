import { computeReport, type TurnReportInput } from "./report.service";

const W = { grammar: 0.4, relevance: 0.4, politeness: 0.2 };
const done = (position: number, grammar: number, relevance: number): TurnReportInput => ({
  position,
  question: "q",
  outcome: "done",
  transcript: "a b c d",
  seconds: 2,
  turn: {
    grammar: { score: grammar },
    relevance: { score: relevance, label: "on_topic" },
    wording: { has_request: false },
  },
});

describe("computeReport", () => {
  it("re-normalises the weights when politeness is missing", () => {
    const r = computeReport([done(1, 80, 60)], W);
    expect(r.overall).toBe(70); // (0.4*80 + 0.4*60) / 0.8
    expect(r.politeness.average).toBeNull();
    expect(r.pronunciation).toBe("NOT_AVAILABLE");
  });
  it("has no overall when nothing was assessed", () => {
    const r = computeReport([{ position: 1, question: "q", outcome: "failed", reason: "down" }], W);
    expect(r.overall).toBeNull();
    expect(r.failedTurns).toHaveLength(1);
  });
  it("counts politeness only for answers with a request", () => {
    const r = computeReport(
      [
        {
          ...done(1, 80, 80),
          turn: {
            grammar: { score: 80 },
            relevance: { score: 80 },
            wording: { has_request: true, request_average: 50 },
          },
        },
      ],
      W,
    );
    expect(r.politeness.average).toBe(50);
  });
});
