import { BadRequestException, ConflictException, ServiceUnavailableException } from "@nestjs/common";
import type { PrismaService } from "../../prisma/prisma.service";
import { FirstAssessmentService } from "./first-assessment.service";
import type { Answer } from "./scoring";
import type { AssessmentSpeechClient } from "./speech.client";

const heard: Answer = {
  text: "I work in a team and we build apps",
  words: 70,
  duration: 39,
  speakingSeconds: 30,
  wpm: 140,
  pauses: 1,
  fillers: 0,
  mistakes: 0,
  corrections: [],
};
const audio = { buffer: Buffer.from("x"), mimetype: "audio/webm" };

/** A one-row table and a rate limit that always allows. */
function fakeDb() {
  let row: Record<string, unknown> | null = null;
  return {
    firstAssessment: {
      findUnique: () => Promise.resolve(row),
      upsert: ({ create, update }: { create: object; update: object }) =>
        Promise.resolve((row = row ? { ...row, ...update } : { ...create })),
      update: ({ data }: { data: object }) => Promise.resolve((row = { ...row, ...data })),
    },
    $queryRaw: () => Promise.resolve([{ count: 1 }]),
    authRateLimit: { deleteMany: () => Promise.resolve() },
  } as unknown as PrismaService;
}

const speech = (analyse: () => Promise<Answer>) => ({ analyse }) as unknown as AssessmentSpeechClient;

describe("FirstAssessmentService", () => {
  it("is done only after all four answers, then refuses more", async () => {
    const service = new FirstAssessmentService(
      fakeDb(),
      speech(() => Promise.resolve(heard)),
    );
    expect((await service.state("u1")).done).toBe(false);
    for (const i of ["0", "1", "2"]) await service.answer("u1", i, audio);
    await expect(service.finish("u1")).rejects.toBeInstanceOf(BadRequestException);
    await service.answer("u1", "3", audio);
    const state = await service.finish("u1");
    expect(state.done).toBe(true);
    expect(state.result!.summary.words).toBe(280);
    await expect(service.answer("u1", "0", audio)).rejects.toBeInstanceOf(ConflictException);
  });

  it("saves nothing when a speech service is down", async () => {
    const service = new FirstAssessmentService(
      fakeDb(),
      speech(() => Promise.reject(new ServiceUnavailableException())),
    );
    await expect(service.answer("u1", "0", audio)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect((await service.state("u1")).answered).toEqual([false, false, false, false]);
  });
});
