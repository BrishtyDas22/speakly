import { relevanceGaps } from "./relevance-gaps";
import { computeReport, politenessFor, type TurnReportInput, ReportService } from "./report.service";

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
  it("adds pronunciation, vocabulary and voice from the service when they are there", () => {
    const r = computeReport(
      [
        {
          ...done(1, 80, 60),
          turn: {
            grammar: { score: 80 },
            relevance: { score: 60 },
            vocabulary: { variety_per_50: 40, overused: [{ word: "very", count: 3 }], repeated: [] },
            speech: {
              level: "ok",
              score: 78,
              weak_words: ["three"],
              flagged: [{ word: "three", ipa: "θɹi" }],
              voice: { label: "energetic", energetic_share: 0.7 },
            },
          },
        },
        {
          ...done(2, 80, 60),
          turn: {
            grammar: { score: 80 },
            speech: { level: "ok", score: 82, voice: { label: "calm", energetic_share: 0.2 } },
          },
        },
      ],
      W,
    );
    expect(r.pronunciation).toEqual({
      average: 80,
      weakWords: ["three"],
      flaggedWords: [{ word: "three", ipa: "θɹi" }],
    });
    expect(r.vocabulary).toEqual({ varietyPer50: 40, frequent: [], overused: ["very"], repeated: [] });
    expect(r.tone).toMatchObject({ energeticShare: 0.45 });
  });
  it("finds a word said in several answers even when no single answer repeats it", () => {
    const say = (position: number, transcript: string): TurnReportInput => ({ ...done(position, 80, 80), transcript });
    const r = computeReport(
      [
        say(1, "I usually start with a greeting"),
        say(2, "We usually agree on a plan"),
        say(3, "Clients usually calm down quickly"),
        say(4, "A short example from daily life"),
      ],
      W,
    );
    expect(r.vocabulary).toMatchObject({ frequent: [{ word: "usually", count: 3, answers: 3 }] });
  });
  it("ignores a withheld pronunciation score", () => {
    const r = computeReport(
      [{ ...done(1, 80, 60), turn: { grammar: { score: 80 }, speech: { level: "withheld", score: null } } }],
      W,
    );
    expect(r.pronunciation).toBe("NOT_AVAILABLE");
  });
  it("adds the delivery card from pace and long pauses", () => {
    const r = computeReport(
      [
        {
          position: 1,
          question: "q",
          outcome: "done",
          transcript: Array.from({ length: 35 }, () => "word").join(" "),
          seconds: 15,
          turn: {
            grammar: { score: 80 },
            relevance: { score: 80 },
            pauses: { measurable: true, long_pauses: 1, longest: 1.2 },
          },
        },
      ],
      W,
    );
    expect(r.delivery).toMatchObject({ paceWpm: 140, longPauses: 1, pausesPerMinute: 4, score: 88 });
    expect(r.fluency.paceWpm).toBe(140);
  });
  it("has no delivery when no answer has a length", () => {
    expect(computeReport([done(1, 80, 80)], W).delivery).not.toBe("NOT_AVAILABLE");
    expect(computeReport([{ position: 1, question: "q", outcome: "failed", reason: "down" }], W).delivery).toBe(
      "NOT_AVAILABLE",
    );
  });
  it("has no overall when nothing was assessed", () => {
    const r = computeReport([{ position: 1, question: "q", outcome: "failed", reason: "down" }], W);
    expect(r.overall).toBeNull();
    expect(r.failedTurns).toHaveLength(1);
  });
  const asking = (position: number, average: number, sentences = 1) => ({
    ...done(position, 80, 80),
    turn: {
      grammar: { score: 80 },
      relevance: { score: 80 },
      wording: {
        has_request: true,
        request_average: average,
        sentences: Array.from({ length: sentences }, () => ({ is_request: true })),
      },
    },
  });

  it("counts politeness only for answers with a request", () => {
    const r = computeReport([asking(1, 50), asking(2, 70), done(3, 80, 80)], W);
    expect(r.politeness.average).toBe(60);
  });

  it("does not score politeness from a single request", () => {
    const r = computeReport([asking(1, 24), done(2, 80, 80)], W);
    expect(r.politeness.average).toBeNull();
    expect(r.overall).toBe(80);
  });

  it("scores one answer that holds two requests", () => {
    expect(computeReport([asking(1, 50, 2)], W).politeness.average).toBe(50);
  });
});

describe("computeReport details for the breakdowns", () => {
  it("keeps grammar edits and where a flagged word was said", () => {
    const edits = [{ said: "buyed", fixed: "bought", at: 1, kind: "change" as const }];
    const report = computeReport(
      [
        {
          position: 1,
          question: "What did you do?",
          outcome: "done",
          attemptId: "a1",
          turn: {
            grammar: { score: 0, sentences: [{ said: "I buyed it.", corrected: "I bought it.", edits }] },
            speech: { level: "ok", score: 70, flagged: [{ word: "bought", ipa: "bɔt", start: 1.2, end: 1.6 }] },
          },
        },
      ],
      { grammar: 1 },
    );
    expect(report.corrections[0].edits).toEqual(edits);
    expect(report.pronunciation).toMatchObject({
      flaggedWords: [{ word: "bought", attemptId: "a1", start: 1.2, end: 1.6 }],
    });
  });
});

describe("relevanceGaps", () => {
  const question = "How did you fix it, and what did you learn from that experience?";

  it("names the part of the question the answer skipped", () => {
    expect(relevanceGaps(question, "We froze a part and it worked.").map((g) => g.point)).toEqual([
      "You did not say what you learned.",
    ]);
  });

  it("finds nothing when the answer covers it", () => {
    expect(relevanceGaps(question, "We froze a part. I learned to test early.")).toEqual([]);
  });
});

describe("ReportService.addFeedback", () => {
  const report = () =>
    computeReport([{ position: 1, question: "Why?", outcome: "done", turn: {}, transcript: "I like it" }], {});

  it("asks once and keeps the stored text on a rebuild", async () => {
    const feedback = jest.fn().mockResolvedValue({ items: [{ position: 1, shortfall: "s", improve: "i" }] });
    const service = new ReportService({} as never, { feedback } as never);
    const first = report();
    await service.addFeedback(first, null);
    const second = report();
    await service.addFeedback(second, first);
    expect(second.turns[0].feedback).toEqual({ shortfall: "s", improve: "i" });
    expect(feedback).toHaveBeenCalledTimes(1);
  });

  it("leaves the report as it is when the engine cannot be used", async () => {
    const service = new ReportService(
      {} as never,
      { feedback: jest.fn().mockRejectedValue(new Error("down")) } as never,
    );
    const built = report();
    await service.addFeedback(built, null);
    expect(built.turns[0].feedback).toBeUndefined();
  });
});

describe("pronunciation note", () => {
  const build = (level: "ok" | "withheld") =>
    computeReport(
      [{ position: 1, question: "q", outcome: "done", turn: { speech: { level, score: level === "ok" ? 80 : null } } }],
      {},
    );

  it("says why there is no score when the audio could not be judged", () => {
    expect(build("withheld").pronunciationNote).toContain("could not be matched");
  });

  it("is left out when there is a score", () => {
    expect(build("ok").pronunciationNote).toBeUndefined();
  });
});

describe("backup opening and reasons", () => {
  it("does not treat an answer that explains with 'if' as missing a reason", () => {
    expect(relevanceGaps("Why does it matter?", "If we only fix what we can see, it comes back.")).toEqual([]);
  });
});

describe("backup opening question", () => {
  it("leaves its answer out of the relevance score", () => {
    const opening = { ...done(1, 80, 16), hint: "the learner's experience or opinion about my week" };
    const r = computeReport([opening, done(2, 80, 90)], W);
    expect(r.relevance.average).toBe(90);
    expect(r.turns[0].relevance).toBeNull();
  });
});

describe("ReportService.addLessons", () => {
  const report = () =>
    ({
      corrections: [
        { position: 1, said: "a", corrected: "b" },
        { position: 2, said: "c", corrected: "d" },
      ],
    }) as never;

  it("puts a lesson only on the corrections the model agrees with", async () => {
    const lesson = { rule: "R", explanation: "E", examples: [], drills: [] };
    const grammar = jest
      .fn()
      .mockResolvedValue({ items: [] })
      .mockResolvedValueOnce({
        items: [
          { id: 0, valid: true, ...lesson },
          { id: 1, valid: false, ...lesson },
        ],
      });
    const target = report() as { corrections: { lesson?: unknown }[] };
    await new ReportService({} as never, { grammar } as never).addLessons(target as never, "B1", null);
    expect(target.corrections.map((c) => c.lesson)).toEqual([lesson, undefined]);
  });
});

describe("politenessFor", () => {
  it("is strict for work superiors, gentle with a colleague and silent with a friend unless rude", () => {
    expect(politenessFor(60, "client")).toBe(60);
    expect(politenessFor(60, "manager")).toBe(60);
    expect(politenessFor(60, "colleague")).toBe(80);
    expect(politenessFor(60, "friend")).toBeNull();
    expect(politenessFor(10, "friend")).toBe(10);
    expect(politenessFor(60)).toBe(60);
  });
});

describe("ReportService.refill", () => {
  const report = () => ({
    turns: [],
    corrections: [],
    vocabulary: {
      words: [{ word: "very", count: 4, answers: 3, uses: [{ position: 1, sentence: "very nice" }], alternatives: [] }],
    },
  });

  it("asks again for missing suggestions, and not twice within five minutes", async () => {
    const update = jest.fn();
    const prisma = {
      roleplaySession: { findUnique: jest.fn().mockResolvedValue({ level: "B1", report: report() }), update },
    };
    const alternatives = jest
      .fn()
      .mockResolvedValue({ items: [{ word: "very", alternatives: [{ word: "really", example: "" }] }] });
    const service = new ReportService(prisma as never, { alternatives } as never);

    await service.refill("s1");
    await service.refill("s1");

    expect(alternatives).toHaveBeenCalledTimes(1);
    const [[saved]] = update.mock.calls as [
      [{ data: { report: { vocabulary: { words: { alternatives: unknown[] }[] } } } }],
    ];
    expect(saved.data.report.vocabulary.words[0].alternatives).toHaveLength(1);
  });
});

describe("ReportService.addPoliteness", () => {
  const report = () => ({
    turns: [{ position: 1, question: "How can I help?", answer: "Give me two days of leave." }],
  });
  const reading = { linguistic_formality_score: 20 };
  afterEach(() => delete process.env.ROLEPLAY_POLITENESS);

  it("is off unless switched on", async () => {
    const politeness = jest.fn();
    await new ReportService({} as never, { politeness } as never).addPoliteness(report() as never, new Map(), null);
    expect(politeness).not.toHaveBeenCalled();
  });

  it("sends the listener and the question, and stores the reading", async () => {
    process.env.ROLEPLAY_POLITENESS = "context";
    const politeness = jest.fn().mockResolvedValue({ items: [reading] });
    const built = report() as unknown as Parameters<ReportService["addPoliteness"]>[0];
    await new ReportService({} as never, { politeness } as never).addPoliteness(built, new Map([[1, "manager"]]), null);
    expect(politeness).toHaveBeenCalledWith({
      turns: [
        expect.objectContaining({
          listener_role: "manager",
          conversation_history: [{ role: "manager", text: "How can I help?" }],
        }),
      ],
    });
    expect(built.turns[0].register).toEqual(reading);
  });
});
