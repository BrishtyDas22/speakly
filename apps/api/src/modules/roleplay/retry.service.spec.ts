import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AudioService } from "./audio.service";
import { RetryService } from "./retry.service";

const prisma = (found: boolean) =>
  ({ roleplaySession: { findFirst: jest.fn().mockResolvedValue(found ? { id: "s1" } : null) } }) as never;
const service = (found = true) => new RetryService(prisma(found), new AudioService());

const wav = { originalname: "a.wav", mimetype: "audio/wav", size: 8, buffer: Buffer.from("RIFF0000") };

describe("RetryService", () => {
  const mode = process.env.ASSESSMENT_MODE;
  beforeEach(() => (process.env.ASSESSMENT_MODE = "http"));
  afterEach(() => {
    process.env.ASSESSMENT_MODE = mode;
    jest.restoreAllMocks();
  });

  it("returns what was heard and how many fillers", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ text: "Um, yes.", fillers: 1 }), { status: 200 }));
    expect(await service().check("u1", wav)).toEqual({ transcript: "Um, yes.", fillers: 1 });
  });

  it("refuses a file that is not a WAV without calling the service", async () => {
    const call = jest.spyOn(global, "fetch");
    await expect(service().check("u1", { ...wav, buffer: Buffer.from("nope") })).rejects.toThrow();
    expect(call).not.toHaveBeenCalled();
  });

  it("keeps each attempt with its recording, and only for the owner", async () => {
    const before = process.env.AUDIO_STORAGE_DIR;
    const dir = mkdtempSync(join(tmpdir(), "retry-"));
    process.env.AUDIO_STORAGE_DIR = dir;
    try {
      jest
        .spyOn(global, "fetch")
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify({ text: "Um.", fillers: 1 }), { status: 200 })),
        );
      const kept = service();
      await Promise.all([kept.add("u1", "s1", 1, wav), kept.add("u1", "s1", 2, wav)]);
      expect((await kept.list("u1", "s1")).map((r) => [r.id, r.position])).toEqual([
        [1, 1],
        [2, 2],
      ]);
      expect(await kept.recording("u1", "s1", 2)).toContain("retry-2.wav");
      await expect(service(false).list("u2", "s1")).rejects.toThrow();
    } finally {
      process.env.AUDIO_STORAGE_DIR = before;
      if (before === undefined) delete process.env.AUDIO_STORAGE_DIR;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
