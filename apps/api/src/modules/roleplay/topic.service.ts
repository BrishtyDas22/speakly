import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HttpStatus, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { RoleplayTopicSeed } from "../../generated/prisma/client";
import { chooseTopic } from "./flow";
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

/** apps/api/prisma/seed-data/roleplay-topics.json; the same path works from src/ and from dist/. */
const TOPICS_FILE = join(__dirname, "..", "..", "..", "prisma", "seed-data", "roleplay-topics.json");

@Injectable()
export class TopicService implements OnModuleInit {
  private readonly log = new Logger("TopicService");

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
    return chooseTopic(active, new Set(used.map((u) => u.topicId)), cycle);
  }
}
