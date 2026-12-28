import { parseAnalysis, parseCreateInput, type ReportRow, toSessionDto } from "./speech-shapes";

const analysis = {
  ielts: 6.5,
  toefl: 4,
  level: "B2",
  criteria: {},
  skills: {},
  toeflDetail: {},
  cefrDetail: {},
  fixes: {},
  feedback: [],
  timedWords: [],
};

describe("parseCreateInput", () => {
  it("reads the topic and the length from the form fields", () => {
    expect(parseCreateInput({ speechTopicId: " hometown ", durationSec: "95.4" })).toEqual({
      speechTopicId: "hometown",
      durationSec: 95,
    });
  });

  it("needs a topic", () => {
    expect(() => parseCreateInput({ durationSec: "60" })).toThrow("speechTopicId is required");
  });

  it.each(["10", "601", "abc", undefined])("refuses a length of %s", (durationSec) => {
    expect(() => parseCreateInput({ speechTopicId: "t", durationSec })).toThrow("between 30 and 600 seconds");
  });

  it("takes the limits from the environment", () => {
    process.env.SPEECH_MIN_SECONDS = "5";
    try {
      expect(parseCreateInput({ speechTopicId: "t", durationSec: "10" }).durationSec).toBe(10);
    } finally {
      delete process.env.SPEECH_MIN_SECONDS;
    }
  });
});

describe("parseAnalysis", () => {
  it("accepts the shape of the AI answer", () => {
    expect(parseAnalysis(analysis)).not.toBeNull();
  });

  it.each([
    ["not an object", "x"],
    ["no level", { ...analysis, level: "D9" }],
    ["ielts is text", { ...analysis, ielts: "6.5" }],
    ["feedback is not a list", { ...analysis, feedback: {} }],
    ["skills missing", { ...analysis, skills: undefined }],
  ])("refuses an answer with %s", (_name, body) => {
    expect(parseAnalysis(body)).toBeNull();
  });
});

describe("toSessionDto", () => {
  const session = {
    id: "s1",
    userId: "u1",
    speechTopicId: "hometown",
    audioPath: "s1.webm",
    durationSec: 60,
    status: "done" as const,
    errorCode: null,
    errorMessage: null,
    retryCount: 0,
    reportId: "r1",
    createdAt: new Date("2026-12-15T10:00:00Z"),
    updatedAt: new Date("2026-12-15T10:00:00Z"),
  };

  it("has no report while the session is not done", () => {
    expect(toSessionDto({ ...session, status: "queued", reportId: null })).not.toHaveProperty("report");
  });

  it("carries the report in the shape of the web app, questions in order", () => {
    const report = {
      id: "r1",
      userId: "u1",
      type: "speech",
      topicTitle: "Your hometown",
      createdAt: new Date("2026-12-15T10:05:00Z"),
      durationSec: 60,
      xp: 100,
      level: "B2",
      ielts: 6.5,
      toefl: 4,
      criteria: {},
      skills: {},
      toeflDetail: {},
      cefrDetail: {},
      fixes: {},
      feedback: [],
      tips: [],
      timedWords: [],
      questions: [
        { position: 2, question: "Q2?", answered: true, audioUrl: null, durationSec: 0, transcript: [] },
        { position: 1, question: "Q1?", answered: true, audioUrl: null, durationSec: 0, transcript: [] },
      ],
    } as unknown as ReportRow;

    const dto = toSessionDto({ ...session, report });

    expect(dto.report).toMatchObject({
      id: "r1",
      topic: "Your hometown",
      ielts: 6.5,
      date: "2026-12-15T10:05:00.000Z",
    });
    expect(dto.report?.questions.map((q) => q.question)).toEqual(["Q1?", "Q2?"]);
  });
});
