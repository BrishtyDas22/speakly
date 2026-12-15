import { parseAnalysis, parseCreateInput } from "./speech-shapes";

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
