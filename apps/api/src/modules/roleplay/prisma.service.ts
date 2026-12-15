// Prisma does not load .env by itself (see prisma.config.ts), so load it before reading DATABASE_URL.
import "dotenv/config";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

/**
 * Database client for the Role Play module (same pattern as the courses module).
 * It connects on the first query, so the app starts even before a database is set up.
 * If more parts need one, this can move to a shared `src/prisma/` folder.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
