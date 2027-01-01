import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HttpStatus, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { RoleplayTopicSeed } from "../../generated/prisma/client";
import { chooseTopic, chooseTopics, type TopicChoice } from "./flow";
import { PrismaService } from "./prisma.service";
import { RoleplayException } from "./roleplay.errors";

interface TopicRow {
  id: string;
  category: string;
  title: string;
  ai_role: string;
  user_role: string;
  listener: "client" | "manager" | "colleague" | "friend";
  situation: string;
  difficulty: "A2" | "B1" | "B2" | "C1" | "C2" | "A1";
}

/** A Surprise Me offer: the first topic plus this many a learner can switch to. */
export const TOPIC_SWITCHES = 5;
/** How long an offer stays usable. */
const OFFER_TTL_MS = 30 * 60 * 1000;

interface TopicOffer {
  userId: string;
  choices: TopicChoice<RoleplayTopicSeed>[];
  expiresAt: number;
}

/** apps/api/prisma/seed-data/roleplay-topics.json; the same path works from src/ and from dist/. */
const TOPICS_FILE = join(__dirname, "..", "..", "..", "prisma", "seed-data", "roleplay-topics.json");

@Injectable()
export class TopicService implements OnModuleInit {
  private readonly log = new Logger("TopicService");
  /** Open Surprise Me offers, kept in memory only: a restart just means the learner picks again. */
  private readonly offers = new Map<string, TopicOffer>();

  constructor(private readonly prisma: PrismaService) {}

  /** Loads the topic list into the table on start. Safe to repeat; it never changes the `active` flag. */
  async onModuleInit(): Promise<void> {
    try {
      const count = await this.syncTopics();
      this.log.log(`Role Play topics in the database: ${count}`);
    } catch (e) {
      this.log.warn(
        `Could not load the Role Play topics (is the database up and migrated?): ${e instanceof Error ? e.name : "error"}`,
      );
    }
  }

  async syncTopics(): Promise<number> {
    const rows = JSON.parse(readFileSync(TOPICS_FILE, "utf-8")) as TopicRow[];
    await this.prisma.$transaction(
      rows.map((r) => {
        const data = {
          title: r.title,
          category: r.category,
          aiRole: r.ai_role,
          userRole: r.user_role,
          listener: r.listener,
          situation: r.situation,
          difficulty: r.difficulty,
        };
        return this.prisma.roleplayTopicSeed.upsert({
          where: { id: r.id },
          update: data,
          create: { id: r.id, ...data },
        });
      }),
      // A remote database (staging) needs more than Prisma's 5 s default for all the topics.
      { timeout: 60_000 },
    );
    return rows.length;
  }

  /**
   * Picks the next Surprise Me topic for a learner: every active topic once per cycle, then a new cycle.
   * The caller records the choice (RoleplayTopicHistory) in the same transaction that creates the session.
   */
  async pickFor(userId: string): Promise<{ seed: RoleplayTopicSeed; cycle: number }> {
    const { active, used, cycle } = await this.cycleFor(userId);
    return chooseTopic(active, used, cycle);
  }

  /**
   * A Surprise Me offer: the topic to suggest first and the ones the learner can switch to. Nothing is
   * written to the history here; only the topic the learner starts with is recorded (by `start`), so a
   * skipped topic can come back later.
   */
  async createOffer(userId: string): Promise<{ offerId: string; topics: RoleplayTopicSeed[] }> {
    const { active, used, cycle } = await this.cycleFor(userId);
    const choices = chooseTopics(active, used, cycle, TOPIC_SWITCHES + 1);
    this.dropExpired();
    const offerId = randomUUID();
    this.offers.set(offerId, { userId, choices, expiresAt: Date.now() + OFFER_TTL_MS });
    return { offerId, topics: choices.map((c) => c.seed) };
  }

  /** The offered topic a learner picked, or null when the offer is unknown, expired, someone else's or lacks it. */
  offerChoice(userId: string, offerId: string, topicId: string): TopicChoice<RoleplayTopicSeed> | null {
    this.dropExpired();
    const offer = this.offers.get(offerId);
    if (!offer || offer.userId !== userId) return null;
    return offer.choices.find((c) => c.seed.id === topicId) ?? null;
  }

  /** An offer is used once: `start` closes it after the session is created. */
  closeOffer(offerId: string): void {
    this.offers.delete(offerId);
  }

  private dropExpired(now = Date.now()): void {
    for (const [id, offer] of this.offers) if (offer.expiresAt <= now) this.offers.delete(id);
  }

  private async cycleFor(userId: string) {
    const active = await this.prisma.roleplayTopicSeed.findMany({ where: { active: true } });
    if (active.length === 0) {
      throw new RoleplayException("NO_TOPICS", "No topics are available right now.", HttpStatus.SERVICE_UNAVAILABLE);
    }
    const last = await this.prisma.roleplayTopicHistory.findFirst({
      where: { userId },
      orderBy: { cycle: "desc" },
      select: { cycle: true },
    });
    const cycle = last?.cycle ?? 1;
    const used = await this.prisma.roleplayTopicHistory.findMany({
      where: { userId, cycle },
      select: { topicId: true },
    });
    return { active, used: new Set(used.map((u) => u.topicId)), cycle };
  }
}
