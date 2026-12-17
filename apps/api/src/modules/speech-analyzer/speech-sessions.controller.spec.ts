import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type CanActivate, type ExecutionContext, type INestApplication, Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaService } from "../../prisma/prisma.service";
import { ApiError } from "../auth/auth.errors";
import { RoleGuard } from "../auth/require-role";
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

/** Stands in for the login: the test names the learner in a header, no header means not logged in. */
@Injectable()
class FakeRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string>; user?: object }>();
    const id = req.headers["x-test-user"];
    if (!id) throw new ApiError("not_logged_in");
    req.user = { id, role: "user" };
    return true;
  }
}

const ORIGIN = "http://localhost:3000"; // the web app, which the real OriginGuard checks on POST
const asLearner = (id = "u1"): Record<string, string> => ({ "x-test-user": id, origin: ORIGIN });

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
      .overrideGuard(RoleGuard)
      .useClass(FakeRoleGuard)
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

  const upload = (fields: Record<string, string>, withAudio = true, headers = asLearner()) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    if (withAudio) form.append("audio", new Blob(["x"], { type: "audio/webm" }), "a.webm");
    return fetch(`${url}/speech/sessions`, { method: "POST", body: form, headers });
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
    const res = await fetch(`${url}/speech/sessions/s1`, { headers: asLearner() });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "s1", status: "queued", retryCount: 0 });
  });

  it("answers 409 when a session that has not failed is retried", async () => {
    const res = await fetch(`${url}/speech/sessions/s1/retry`, { method: "POST", headers: asLearner() });

    expect(res.status).toBe(409);
  });

  describe("who the learner is", () => {
    it("answers 401 without a login", async () => {
      expect((await upload({ speechTopicId: "hometown", durationSec: "60" }, true, { origin: ORIGIN })).status).toBe(
        401,
      );
      expect((await fetch(`${url}/speech/sessions/s1`)).status).toBe(401);
      expect(
        (await fetch(`${url}/speech/sessions/s1/retry`, { method: "POST", headers: { origin: ORIGIN } })).status,
      ).toBe(401);
    });

    it("answers 403 to a POST that does not come from the web app", async () => {
      const res = await upload({ speechTopicId: "hometown", durationSec: "60" }, true, { "x-test-user": "u1" });

      expect(res.status).toBe(403);
    });

    it("uses the logged-in learner, not an id in the URL", async () => {
      db.speechSession.findFirst.mockClear();

      await fetch(`${url}/speech/sessions/s1`, { headers: asLearner("u9") });

      expect(db.speechSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "s1", userId: "u9" } }),
      );
    });

    it("no longer has the old routes with a learner id in the URL", async () => {
      const res = await fetch(`${url}/users/u1/speech/sessions/s1`, { headers: asLearner() });

      expect(res.status).toBe(404);
    });
  });
});
