import { newReport, toWebReport } from "./speech-report.shapes";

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
