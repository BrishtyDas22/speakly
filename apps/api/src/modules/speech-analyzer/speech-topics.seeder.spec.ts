import type { PrismaService } from "../../prisma/prisma.service";
import { readTopics, SpeechTopicsSeeder } from "./speech-topics.seeder";

describe("speech topics file", () => {
  const topics = readTopics();

  it("has topics with unique ids and 3 questions each", () => {
    expect(topics.length).toBeGreaterThan(0);
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
    for (const t of topics) expect(t.questions).toHaveLength(3);
  });

  it("has a title, a description and a position on every topic", () => {
    topics.forEach((t, i) => {
      expect(t.title).not.toBe("");
      expect(t.description).not.toBe("");
      expect(t.position).toBe(i);
    });
  });
});

describe("SpeechTopicsSeeder", () => {
  it("adds the topics and keeps the ones that are already there", async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 20 });
    const seeder = new SpeechTopicsSeeder({ speechTopic: { createMany } } as unknown as PrismaService);

    await seeder.onApplicationBootstrap();

    expect(createMany).toHaveBeenCalledWith({ data: readTopics(), skipDuplicates: true });
  });

  it("does not stop the API when the database is not ready", async () => {
    const createMany = jest.fn().mockRejectedValue(new Error("no database"));
    const seeder = new SpeechTopicsSeeder({ speechTopic: { createMany } } as unknown as PrismaService);

    await expect(seeder.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
