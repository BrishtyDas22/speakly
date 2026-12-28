import { SpeechAssessmentController } from "./speech-assessment.module";
import { DAILY_SCORINGS, SpeechAssessmentService } from "./speech-assessment.service";
import { speechReport } from "./speech-report";
import { NothingHeardError, type SpeechServiceClient } from "./speech-service.client";
import { isSpeechWav, PART_SECONDS, secondsOf, splitWav } from "./wav";

function wavOf(seconds: number): Buffer {
  const data = seconds * 32000;
  const wav = Buffer.alloc(44 + data);
  wav.write("RIFF", 0, "ascii");
  wav.write("WAVE", 8, "ascii");
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36, "ascii");
  wav.writeUInt32LE(data, 40);
  return wav;
}

const heard = { transcript: "I like my town", grammar: { score: 80 }, relevance: { score: 60 } };
const serviceWith = (assess: SpeechServiceClient["assess"]) =>
  new SpeechAssessmentService({ assess } as unknown as SpeechServiceClient);
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe("speech assessment", () => {
  it("lets only a signed-in learner send a recording", () => {
    expect(Reflect.getMetadata("auth:role", SpeechAssessmentController)).toBe("user");
  });

  it("splits a five minute recording into parts the service accepts, losing nothing", () => {
    const parts = splitWav(wavOf(300));
    expect(parts.length).toBe(3);
    for (const part of parts) {
      expect(isSpeechWav(part)).toBe(true);
      expect(secondsOf(part)).toBeLessThanOrEqual(PART_SECONDS);
    }
    expect(parts.reduce((n, p) => n + secondsOf(p), 0)).toBeCloseTo(300);
  });

  it("refuses a file that is not a WAV, and a recording over six minutes", () => {
    const service = serviceWith(() => Promise.resolve(heard));
    expect(() => service.start("u1", Buffer.from("not audio"), "Topic", [])).toThrow("WAV");
    expect(() => service.start("u1", wavOf(361), "Topic", [])).toThrow("under 6 minutes");
  });

  it("scores in the background and shows the job only to its learner", async () => {
    const service = serviceWith(() => Promise.resolve(heard));
    const { id } = service.start("u1", wavOf(200), "Topic", ["Why?"]);
    expect(service.find("u1", id).status).toBe("PENDING");
    await settle();
    expect(service.find("u1", id)).toMatchObject({ status: "READY", report: { overall: 70 } });
    expect(() => service.find("u2", id)).toThrow("not being scored");
  });

  it("takes one recording at a time and only a few a day from each learner", async () => {
    const service = serviceWith(() => Promise.resolve(heard));
    service.start("u1", wavOf(2), "Topic", []);
    expect(() => service.start("u1", wavOf(2), "Topic", [])).toThrow("still being scored");
    await settle();
    for (let i = 1; i < DAILY_SCORINGS; i++) {
      service.start("u1", wavOf(2), "Topic", []);
      await settle();
    }
    expect(() => service.start("u1", wavOf(2), "Topic", [])).toThrow("today");
    expect(service.start("u2", wavOf(2), "Topic", []).id).toBeDefined();
  });

  it("says when nothing could be heard", async () => {
    const service = serviceWith(() => Promise.reject(new NothingHeardError("silent")));
    const { id } = service.start("u1", wavOf(2), "Topic", []);
    await settle();
    expect(service.find("u1", id)).toMatchObject({ status: "FAILED" });
  });

  it("has its own scoring: grammar and relevance only, never politeness", () => {
    const report = speechReport([
      { seconds: 60, result: heard },
      { seconds: 60, result: null },
    ]);
    expect(report).toMatchObject({ overall: 70, politeness: { average: null }, pronunciation: "NOT_AVAILABLE" });
    expect(report.notAssessedTurns).toEqual([{ position: 2, reason: "Nothing was heard." }]);
  });
});
