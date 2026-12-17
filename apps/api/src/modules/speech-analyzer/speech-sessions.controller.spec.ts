import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient } from "./speech-ai.client";
import { SpeechAnalyzerModule } from "./speech-analyzer.module";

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
};

describe("Speech session routes", () => {
  let app: INestApplication;
  let folder: string;
  let url: string;
  const db = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: "u1" }) },
    speechTopic: { findUnique: jest.fn().mockResolvedValue({ id: "hometown", isActive: true }) },
    speechSession: {
      create: jest.fn().mockResolvedValue(row),
      findFirst: jest.fn().mockResolvedValue(row),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }), // the background run stops at once
    },
  };

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "speech-"));
    process.env.SPEECH_AUDIO_DIR = folder;
    const module = await Test.createTestingModule({ imports: [SpeechAnalyzerModule] })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideProvider(SpeechAiClient)
      .useValue({ analyze: jest.fn() })
      .compile();
    app = module.createNestApplication();
    await app.listen(0);
    url = (await app.getUrl()).replace("[::1]", "localhost");
  });

  afterAll(async () => {
    await app.close();
    delete process.env.SPEECH_AUDIO_DIR;
    await rm(folder, { recursive: true, force: true });
  });

  const upload = (fields: Record<string, string>, withAudio = true) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    if (withAudio) form.append("audio", new Blob(["x"], { type: "audio/webm" }), "a.webm");
    return fetch(`${url}/users/u1/speech/sessions`, { method: "POST", body: form });
  };

  it("answers 202 with a queued session", async () => {
    const res = await upload({ speechTopicId: "hometown", durationSec: "60" });

    expect(res.status).toBe(202);
    expect(await res.json()).toMatchObject({ id: "s1", status: "queued" });
  });

  it("answers 400 without a recording", async () => {
    const res = await upload({ speechTopicId: "hometown", durationSec: "60" }, false);

    expect(res.status).toBe(400);
  });

  it("answers 400 for a recording that is too short", async () => {
    const res = await upload({ speechTopicId: "hometown", durationSec: "5" });

    expect(res.status).toBe(400);
  });

  it("shows the status of a session", async () => {
    const res = await fetch(`${url}/users/u1/speech/sessions/s1`);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "s1", status: "queued", retryCount: 0 });
  });

  it("answers 409 when a session that has not failed is retried", async () => {
    const res = await fetch(`${url}/users/u1/speech/sessions/s1/retry`, { method: "POST" });

    expect(res.status).toBe(409);
  });
});
