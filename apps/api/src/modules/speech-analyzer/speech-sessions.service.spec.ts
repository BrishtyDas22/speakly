import { ConflictException, NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient, SpeechAiError } from "./speech-ai.client";
import type { SpeechAudioService } from "./speech-audio.service";
import type { SpeechScoringService } from "./speech-scoring.service";
import { SpeechSessionsService } from "./speech-sessions.service";

const has = (o: object) => expect.objectContaining(o) as unknown as object;
const anyString = expect.any(String) as unknown as string;
const topic = { id: "hometown", title: "Your hometown", description: "d", questions: ["Q1?", "Q2?"], isActive: true };
const row = {
  id: "s1",
  userId: "u1",
  speechTopicId: "hometown",
  audioPath: "s1.webm",
  durationSec: 60,
  status: "queued",
  errorCode: null,
  errorMessage: null,
  retryCount: 0,
  reportId: null,
  createdAt: new Date("2026-12-15T10:00:00Z"),
  updatedAt: new Date("2026-12-15T10:00:00Z"),
};
const analysis = {
  ielts: 6.5, toefl: 4, level: "B2", criteria: {}, skills: {}, toeflDetail: {}, cefrDetail: {}, fixes: {},
  feedback: [], timedWords: [],
}; // prettier-ignore

function setup(ai: Partial<SpeechAiClient> = {}) {
  const speechSession = {
    create: jest.fn().mockResolvedValue(row),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    findFirst: jest.fn().mockResolvedValue(row),
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    findUniqueOrThrow: jest.fn().mockResolvedValue({ ...row, status: "processing", speechTopic: topic }),
    update: jest.fn().mockResolvedValue({}),
  };
  const report = { create: jest.fn().mockResolvedValue({ id: "r1" }) };
  const db = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: "u1" }) },
    speechTopic: { findUnique: jest.fn().mockResolvedValue(topic) },
    speechSession,
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn({ report, speechSession })),
  };
  const audio = { save: jest.fn().mockResolvedValue("s1.webm"), read: jest.fn().mockResolvedValue(Buffer.from("a")) };
  const client = { analyze: jest.fn().mockResolvedValue(analysis), ...ai };
  const service = new SpeechSessionsService(
    db as unknown as PrismaService,
    audio as unknown as SpeechAudioService,
    client as unknown as SpeechAiClient,
    { request: jest.fn() } as unknown as SpeechScoringService,
  );
  return { service, db, audio, client, speechSession, report };
}

const file = { mimetype: "audio/webm", size: 10, buffer: Buffer.from("a") };

afterEach(() => {
  delete process.env.SPEECH_MAX_ACTIVE_PER_USER;
  delete process.env.SPEECH_MAX_PER_DAY;
  delete process.env.SPEECH_MAX_PARALLEL;
});

describe("create", () => {
  it("saves the recording, queues the session and starts the analysis", async () => {
    const { service, audio, speechSession } = setup();
    const run = jest.spyOn(service, "run").mockResolvedValue();

    const dto = await service.create("u1", { speechTopicId: "hometown", durationSec: 60 }, file);

    expect(audio.save).toHaveBeenCalledWith(anyString, file);
    expect(speechSession.create).toHaveBeenCalledWith({
      data: has({ userId: "u1", speechTopicId: "hometown", audioPath: "s1.webm", durationSec: 60 }),
    });
    expect(dto).toMatchObject({ id: "s1", status: "queued", reportId: null });
    expect(run).toHaveBeenCalledWith("s1");
  });

  it("refuses a new recording while the learner still has one waiting or being analysed", async () => {
    const { service, audio, speechSession } = setup();
    speechSession.count.mockResolvedValueOnce(1); // active sessions

    await expect(service.create("u1", { speechTopicId: "hometown", durationSec: 60 }, file)).rejects.toMatchObject({
      status: 429,
    });
    expect(speechSession.count).toHaveBeenCalledWith({
      where: { userId: "u1", status: { in: ["queued", "processing"] } },
    });
    expect(audio.save).not.toHaveBeenCalled(); // a refused upload leaves no file
    expect(speechSession.create).not.toHaveBeenCalled();
  });

  it("refuses a new recording after the daily limit", async () => {
    process.env.SPEECH_MAX_PER_DAY = "3";
    const { service, audio } = setup();
    const count = (service as unknown as { db: { speechSession: { count: jest.Mock } } }).db.speechSession.count;
    count.mockResolvedValueOnce(0).mockResolvedValueOnce(3); // none active, 3 today

    await expect(service.create("u1", { speechTopicId: "hometown", durationSec: 60 }, file)).rejects.toMatchObject({
      status: 429,
    });
    expect(audio.save).not.toHaveBeenCalled();
  });

  it("does not save anything for an unknown topic", async () => {
    const { service, db, audio } = setup();
    db.speechTopic.findUnique.mockResolvedValue(null);

    await expect(service.create("u1", { speechTopicId: "x", durationSec: 60 }, file)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(audio.save).not.toHaveBeenCalled();
  });

  it("does not save anything for an unknown user", async () => {
    const { service, db, audio } = setup();
    db.user.findUnique.mockResolvedValue(null);

    await expect(service.create("nobody", { speechTopicId: "hometown", durationSec: 60 }, file)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(audio.save).not.toHaveBeenCalled();
  });
});

describe("run", () => {
  it("saves the report with the topic's questions and marks the session done", async () => {
    const { service, client, report, speechSession } = setup();

    await service.run("s1");

    expect(client.analyze).toHaveBeenCalledWith(has({ topic: "Your hometown", questions: ["Q1?", "Q2?"] }));
    expect(report.create).toHaveBeenCalledWith({
      data: has({
        userId: "u1",
        type: "speech",
        ielts: 6.5,
        xp: 90, // 2 questions x 20 + 50 for the full session
        questions: { create: [has({ position: 1 }), has({ position: 2 })] },
      }),
    });
    expect(speechSession.update).toHaveBeenCalledWith({
      where: { id: "s1" },
      data: { status: "done", reportId: "r1" },
    });
  });

  it("marks the session failed with the reason when the AI cannot help", async () => {
    const { service, speechSession, report } = setup({
      analyze: jest.fn().mockRejectedValue(new SpeechAiError("NO_SPEECH", "We could not hear any speech.")),
    });

    await service.run("s1");

    expect(report.create).not.toHaveBeenCalled();
    expect(speechSession.update).toHaveBeenCalledWith({
      where: { id: "s1" },
      data: { status: "failed", errorCode: "NO_SPEECH", errorMessage: "We could not hear any speech." },
    });
  });

  it("gives no XP when the recording is not about the topic", async () => {
    const offTopic = { ...analysis, skills: { relevance: { score: 5, reason: "x" } } };
    const { service, report } = setup({ analyze: jest.fn().mockResolvedValue(offTopic) });

    await service.run("s1");

    expect(report.create).toHaveBeenCalledWith({ data: has({ xp: 0 }) });
  });

  it("marks the session failed when something unexpected happens", async () => {
    const { service, speechSession } = setup({ analyze: jest.fn().mockRejectedValue(new Error("boom")) });

    await service.run("s1");

    expect(speechSession.update).toHaveBeenCalledWith({
      where: { id: "s1" },
      data: has({ status: "failed", errorCode: "INTERNAL" }),
    });
  });

  it("does nothing when the session is not queued any more", async () => {
    const { service, client, speechSession } = setup();
    speechSession.updateMany.mockResolvedValue({ count: 0 });

    await service.run("s1");

    expect(client.analyze).not.toHaveBeenCalled();
  });
});

describe("retry", () => {
  it("queues a failed session again and counts the retry", async () => {
    const { service, speechSession } = setup();
    const run = jest.spyOn(service, "run").mockResolvedValue();

    await service.retry("u1", "s1");

    expect(speechSession.updateMany).toHaveBeenCalledWith({
      where: { id: "s1", userId: "u1", status: "failed" },
      data: { status: "queued", errorCode: null, errorMessage: null, retryCount: { increment: 1 } },
    });
    expect(run).toHaveBeenCalledWith("s1");
  });

  it("refuses a session that has not failed", async () => {
    const { service, speechSession } = setup();
    speechSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.retry("u1", "s1")).rejects.toBeInstanceOf(ConflictException);
  });

  it("does not show another learner's session", async () => {
    const { service, speechSession } = setup();
    speechSession.updateMany.mockResolvedValue({ count: 0 });
    speechSession.findFirst.mockResolvedValue(null);

    await expect(service.retry("u2", "s1")).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.get("u2", "s1")).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("onApplicationBootstrap", () => {
  it("fails what was running and queues what was waiting again, oldest first", async () => {
    const { service, speechSession } = setup();
    const run = jest.spyOn(service, "run").mockResolvedValue();
    speechSession.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);

    await service.onApplicationBootstrap();

    expect(speechSession.updateMany).toHaveBeenCalledWith({
      where: { status: "processing" },
      data: has({ status: "failed", errorCode: "INTERRUPTED" }),
    });
    expect(speechSession.findMany).toHaveBeenCalledWith({
      where: { status: "queued" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    expect(run.mock.calls.map(([id]) => id)).toEqual(["a", "b"]); // oldest first
  });

  it("starts as many waiting sessions as the limit allows and keeps the rest waiting", async () => {
    process.env.SPEECH_MAX_PARALLEL = "1";
    const { service, speechSession } = setup();
    const run = jest.spyOn(service, "run").mockReturnValue(new Promise(() => undefined)); // never finishes
    speechSession.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);

    await service.onApplicationBootstrap();

    expect(run.mock.calls.map(([id]) => id)).toEqual(["a"]);
  });

  it("does not stop the start of the server when the database is not up", async () => {
    const { service, speechSession } = setup();
    speechSession.updateMany.mockRejectedValue(new Error("db down"));

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
