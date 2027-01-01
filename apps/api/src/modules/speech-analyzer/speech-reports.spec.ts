import type { PrismaService } from "../../prisma/prisma.service";
import { newReport, toWebReport } from "./speech-report.shapes";
import { SpeechReportsService } from "./speech-reports.service";

const body = {
  id: "r_abc1234",
  topic: "My day",
  date: "2026-12-24T10:00:00.000Z",
  durationSec: 41.6,
  level: "B1",
  category: "fluency",
  tips: ["Slow down.", 5],
  questions: [{ question: "What did you do?", answered: true, audioUrl: "blob:x" }],
  fluency: { wpm: 120 },
  xp: 9999,
  userId: "someone-else",
};

describe("speech reports", () => {
  it("keeps only the known fields", () => {
    const report = newReport(JSON.stringify(body));

    expect(report).toMatchObject({ id: "r_abc1234", durationSec: 42, level: "B1", tips: ["Slow down."] });
    expect(report.questions).toEqual([{ position: 0, question: "What did you do?", answered: true }]);
    expect(report).not.toHaveProperty("userId");
    expect(report).not.toHaveProperty("xp");
  });

  it("keeps a role target only when it is complete", () => {
    const target = { role: "SQA", level: "Basic", fluencyBand: 5, pronunciation: 70 };
    const kept = newReport(JSON.stringify({ ...body, roleTarget: { ...target, extra: "x" } }));

    expect(kept.roleTarget).toEqual(target);
    expect(newReport(JSON.stringify({ ...body, roleTarget: { role: "SQA" } })).roleTarget).toBeNull();
  });

  it("refuses a bad id or missing questions", () => {
    expect(() => newReport(JSON.stringify({ ...body, id: "../../etc" }))).toThrow();
    expect(() => newReport(JSON.stringify({ ...body, questions: [] }))).toThrow();
    expect(() => newReport("not json")).toThrow();
  });

  it("gives the browser the download address, not the file name", () => {
    const report = newReport(JSON.stringify(body));
    const web = toWebReport({ ...report, userId: "u1", xp: 0, audioUrl: "r_abc1234.webm", audioDurationSec: 42 });

    expect(web.audio).toEqual({ url: "/api/speech/reports/r_abc1234/audio", durationSec: 42 });
    expect(web.date).toBe(body.date);
  });
});

it("keeps the course topic of a course report", () => {
  const course = { ...body, type: "course", courseId: "c1", topicId: "t1", category: undefined };
  expect(newReport(JSON.stringify(course))).toMatchObject({
    type: "course",
    courseId: "c1",
    lessonTopicId: "t1",
    category: "fluency",
  });
  expect(() => newReport(JSON.stringify({ ...course, topicId: undefined }))).toThrow();
});

describe("SpeechReportsService.list", () => {
  it("leaves out reports made by the session API", async () => {
    const row = (id: string, category: string | null) => ({
      ...newReport(JSON.stringify({ ...body, id })),
      category,
      userId: "u1",
      xp: 0,
      audioUrl: null,
      audioDurationSec: null,
    });
    const rows = [row("r_topic01", "fluency"), row("r_session1", null)];
    const findMany = jest.fn(({ where }: { where: { category?: { not: null } } }) =>
      Promise.resolve(rows.filter((r) => !where.category || r.category !== null)),
    );
    const service = new SpeechReportsService({ report: { findMany } } as unknown as PrismaService);

    const list = await service.list("u1");

    expect(list.map((r) => r.id)).toEqual(["r_topic01"]);
  });
});

it("keeps a grammar or vocabulary result only when it has the fields the web reads", () => {
  const body = { id: "r_abcd1", topic: "Topic", questions: [{ question: "Why?" }] };
  const grammar = { text: "I goes.", wordCount: 2, sentences: [] };
  const kept = newReport(JSON.stringify({ ...body, grammar, vocabulary: { text: "x" } }));
  expect(kept.grammar).toEqual(grammar);
  expect(kept.vocabulary).toBeNull();
});
