import { toReport } from "./report";

// Reports come from teammates, so missing or broken fields must not crash the user pages.
const bare = {
  id: "r",
  userId: "u",
  type: "speech" as const,
  topicTitle: "Hometown",
  createdAt: new Date("2026-01-01"),
  durationSec: 0,
  xp: 5,
  level: null,
  ielts: null,
  toefl: null,
  criteria: null,
  skills: null,
  toeflDetail: null,
  cefrDetail: null,
  fixes: null,
  feedback: null,
  tips: [],
  audioUrl: null,
  audioDurationSec: null,
  courseId: null,
  lessonTopicId: null,
  questions: [],
};

it("maps a row with nothing scored", () => {
  expect(toReport(bare)).toMatchObject({
    topic: "Hometown",
    date: "2026-01-01T00:00:00.000Z",
    level: null,
    criteria: null,
    skills: null,
    fixes: null,
    feedback: [],
    questions: [],
    audio: undefined,
  });
});

it("drops half-filled or wrong data instead of passing it on", () => {
  const report = toReport({
    ...bare,
    ielts: 6.5,
    criteria: { fluency: 6 },
    skills: "x",
    fixes: {},
    questions: [
      { question: "Q", answered: false, audioUrl: null, durationSec: 0, transcript: "x", sampleAnswer: null },
    ],
  });
  expect(report).toMatchObject({ level: "B2", criteria: null, skills: null, fixes: null });
  expect(report.questions[0].transcript).toEqual([]);
});

it("keeps complete data and the recording", () => {
  const criteria = { fluency: 6, lexical: 6, grammar: 5.5, pronunciation: 7 };
  const report = toReport({ ...bare, criteria, audioDurationSec: 90, courseId: "c", lessonTopicId: "t" });
  expect(report).toMatchObject({ criteria, audio: { url: null, durationSec: 90 }, courseId: "c", topicId: "t" });
});
