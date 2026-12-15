import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

/** apps/api/prisma/seed-data/speech-topics.json; the same path works from src/ and from dist/. */
export const TOPICS_FILE = join(__dirname, "..", "..", "..", "prisma", "seed-data", "speech-topics.json");

export interface SeedTopic {
  id: string;
  title: string;
  description: string;
  imageKeywords: string;
  questions: string[];
  position: number;
}

export function readTopics(file = TOPICS_FILE): SeedTopic[] {
  return JSON.parse(readFileSync(file, "utf-8")) as SeedTopic[];
}

/**
 * Puts the topics of the Speech Analyzer in the database when the API starts. A topic that is already there is
 * left as it is, so a change made later in the database is never overwritten.
 */
@Injectable()
export class SpeechTopicsSeeder implements OnApplicationBootstrap {
  private readonly log = new Logger("SpeechTopicsSeeder");

  constructor(private readonly db: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      const { count } = await this.db.speechTopic.createMany({ data: readTopics(), skipDuplicates: true });
      if (count > 0) this.log.log(`added ${count} speech topics`);
    } catch {
      this.log.warn("could not add the speech topics"); // the database may not be up yet
    }
  }
}
