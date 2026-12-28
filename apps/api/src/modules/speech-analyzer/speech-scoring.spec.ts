import type { PrismaService } from "../../prisma/prisma.service";
import type { SpeechAiClient } from "./speech-ai.client";
import { NothingHeardError, type SpeechAssessmentClient } from "./speech-assessment.client";
import type { SpeechAudioService } from "./speech-audio.service";
import { speechReport } from "./speech-report";
import { SpeechScoringService } from "./speech-scoring.service";
import { PART_SECONDS, readSpeechWav, secondsOf, splitWav } from "./wav";

/** A WAV as ffmpeg writes it: a LIST chunk sits between the format and the audio. */
function wavOf(seconds: number): Buffer {
  const data = seconds * 32000;
  const wav = Buffer.alloc(56 + data);
  wav.write("RIFF", 0, "ascii");
  wav.write("WAVEfmt ", 8, "ascii");
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt16LE(16, 34);
  wav.write("LIST", 36, "ascii");
  wav.writeUInt32LE(4, 40);
  wav.write("data", 48, "ascii");
  wav.writeUInt32LE(data, 52);
  return wav;
}

const heard = { transcript: "I like my town", grammar: { score: 80 }, relevance: { score: 60 } };
const job = { reportId: "r1", userId: "u1", audioPath: "s1.webm", question: "Town: why?" };

function setup(assess: () => Promise<unknown> = () => Promise.resolve(heard), recent: string[] = []) {
  const report = {
    update: jest.fn().mockResolvedValue({}),
    findMany: jest.fn().mockResolvedValue(recent.map((status) => ({ assessment: { status } }))),
  };
  const service = new SpeechScoringService(
    { report } as unknown as PrismaService,
    { read: jest.fn().mockResolvedValue(Buffer.from("a")) } as unknown as SpeechAudioService,
    { toWav: jest.fn().mockResolvedValue(wavOf(200)) } as unknown as SpeechAiClient,
    { assess } as unknown as SpeechAssessmentClient,
  );
  const calls = report.update.mock.calls as unknown as [{ data: { assessment: unknown } }][];
  const saved = () => calls.map(([args]) => args.data.assessment);
  return { service, report, saved };
}

describe("speech scoring", () => {
  beforeEach(() => (process.env.SPEECH_ASSESSMENT = "real"));
  afterEach(() => delete process.env.SPEECH_ASSESSMENT);

  it("reads the audio out of an ffmpeg WAV and splits it, losing nothing", () => {
    const wav = readSpeechWav(wavOf(300));
    const parts = splitWav(wav!);
    expect(parts.length).toBe(3);
    for (const part of parts) expect(secondsOf(part)).toBeLessThanOrEqual(PART_SECONDS);
    expect(parts.reduce((n, p) => n + secondsOf(p), 0)).toBeCloseTo(300);
    expect(readSpeechWav(Buffer.from("not audio at all"))).toBeNull();
  });

  it("does nothing unless it is switched on", async () => {
    delete process.env.SPEECH_ASSESSMENT;
    const { service, report } = setup();
    await service.request(job);
    expect(report.update).not.toHaveBeenCalled();
  });

  it("saves the scores on the report", async () => {
    const { service, saved } = setup();
    await service.score(job);
    expect(saved()).toEqual([
      expect.objectContaining({ status: "ready", report: expect.objectContaining({ overall: 70 }) as unknown }),
    ]);
  });

  it("limits each learner a day, not counting failed ones", async () => {
    const full = setup(undefined, ["ready", "ready", "ready", "ready", "pending"]);
    await full.service.request(job);
    expect(full.saved()).toEqual([expect.objectContaining({ status: "skipped" })]);

    const failed = setup(undefined, ["failed", "failed", "failed", "failed", "failed"]);
    jest.spyOn(failed.service, "score").mockResolvedValue();
    await failed.service.request(job);
    expect(failed.saved()).toEqual([{ status: "pending" }]);
  });

  it("says when it could not score, and never throws", async () => {
    const silent = setup(() => Promise.reject(new NothingHeardError("silent")));
    await silent.service.score(job);
    const down = setup(() => Promise.reject(new Error("down")));
    await down.service.score(job);
    expect([...silent.saved(), ...down.saved()]).toEqual([
      expect.objectContaining({ status: "failed" }),
      expect.objectContaining({ status: "failed" }),
    ]);
  });

  it("has its own scoring: grammar and relevance only, never politeness", () => {
    const report = speechReport([
      { seconds: 60, result: heard },
      { seconds: 60, result: null },
    ]);
    expect(report).toMatchObject({ overall: 70, politeness: { average: null }, pronunciation: "NOT_AVAILABLE" });
  });
});
