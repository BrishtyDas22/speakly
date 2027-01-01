import { RoleplayService } from "./roleplay.service";
import { TOPIC_SWITCHES, TopicService } from "./topic.service";

const seeds = Array.from({ length: 8 }, (_, i) => ({
  id: `t${i}`,
  title: `Topic ${i}`,
  category: "work",
  aiRole: "manager",
  userRole: "employee",
  listener: "manager",
  situation: `Situation ${i}`,
  difficulty: "B1",
  active: true,
}));

function topicService(history: { topicId: string; cycle: number }[] = []) {
  const prisma = {
    roleplayTopicSeed: { findMany: jest.fn().mockResolvedValue(seeds) },
    roleplayTopicHistory: {
      findFirst: jest
        .fn()
        .mockResolvedValue(history.length ? { cycle: Math.max(...history.map((h) => h.cycle)) } : null),
      findMany: jest.fn().mockResolvedValue(history.map((h) => ({ topicId: h.topicId }))),
    },
  };
  return new TopicService(prisma as never);
}

describe("Surprise Me topic offer", () => {
  it("offers the first topic and 5 more to switch to, none already used", async () => {
    const topics = topicService([{ topicId: "t0", cycle: 1 }]);
    const offer = await topics.createOffer("u1");
    expect(offer.topics).toHaveLength(TOPIC_SWITCHES + 1);
    expect(new Set(offer.topics.map((t) => t.id)).size).toBe(TOPIC_SWITCHES + 1);
    expect(offer.topics.map((t) => t.id)).not.toContain("t0");
  });

  it("gives back only a topic from the learner's own offer", async () => {
    const topics = topicService();
    const { offerId, topics: offered } = await topics.createOffer("u1");
    expect(topics.offerChoice("u1", offerId, offered[2].id)?.seed.id).toBe(offered[2].id);
    expect(topics.offerChoice("u2", offerId, offered[2].id)).toBeNull();
    const notOffered = seeds.find((s) => !offered.some((o) => o.id === s.id))!;
    expect(topics.offerChoice("u1", offerId, notOffered.id)).toBeNull();
    topics.closeOffer(offerId);
    expect(topics.offerChoice("u1", offerId, offered[2].id)).toBeNull();
  });

  it("forgets an offer after 30 minutes", async () => {
    const topics = topicService();
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    const { offerId, topics: offered } = await topics.createOffer("u1");
    now.mockReturnValue(1_000_000 + 30 * 60 * 1000);
    expect(topics.offerChoice("u1", offerId, offered[0].id)).toBeNull();
    now.mockRestore();
  });
});

describe("RoleplayService.start with a topic offer", () => {
  function setup(offerChoice: unknown) {
    const tx = {
      roleplaySession: {
        updateMany: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: "s1", turns: [] }),
      },
      roleplayTopicHistory: { create: jest.fn() },
    };
    const prisma = {
      roleplaySession: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const engine = {
      start: jest.fn().mockResolvedValue({
        status: "accepted",
        topic_id: "t3",
        topic_title: "Topic 3",
        scenario: { setting: "x", ai_role: "x", user_role: "x", goal: "x", level: "B1", listener: "manager" },
        first_question: { text: "Hi?", type: "short", hint: "", listener: "manager", min_seconds: null },
        meta: { provider: "static", fallback: false },
      }),
    };
    const topics = {
      offerChoice: jest.fn().mockReturnValue(offerChoice),
      closeOffer: jest.fn(),
      pickFor: jest.fn(),
    };
    const service = new RoleplayService(
      prisma as never,
      engine as never,
      topics as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest.spyOn(service as never, "view").mockReturnValue({ id: "s1" } as never);
    return { service, engine, topics, tx };
  }

  it("starts with the chosen topic, records only that one and closes the offer", async () => {
    const { service, engine, topics, tx } = setup({ seed: seeds[3], cycle: 2 });
    const res = await service.start("u1", { mode: "surprise", offerId: "o1", topicId: "t3" });
    expect(res.status).toBe("ACCEPTED");
    expect(topics.pickFor).not.toHaveBeenCalled();
    expect((engine.start.mock.calls[0] as [{ seed: { id: string } }])[0].seed.id).toBe("t3");
    expect(tx.roleplayTopicHistory.create).toHaveBeenCalledWith({ data: { userId: "u1", topicId: "t3", cycle: 2 } });
    expect(topics.closeOffer).toHaveBeenCalledWith("o1");
  });

  it("asks to pick again when the offer is gone", async () => {
    const { service, engine } = setup(null);
    await expect(service.start("u1", { mode: "surprise", offerId: "old", topicId: "t3" })).rejects.toMatchObject({
      response: { error: { message: "This topic choice has expired. Please pick a topic again." } },
    });
    expect(engine.start).not.toHaveBeenCalled();
  });

  it("still picks a topic itself when no offer is sent", async () => {
    const { service, topics } = setup(null);
    topics.pickFor.mockResolvedValue({ seed: seeds[1], cycle: 1 });
    await service.start("u1", { mode: "surprise" });
    expect(topics.pickFor).toHaveBeenCalledWith("u1");
    expect(topics.offerChoice).not.toHaveBeenCalled();
  });
});
