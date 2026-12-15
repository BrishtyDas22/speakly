// Fake data for your own database. Run from apps/api:
//   pnpm build && ALLOW_DEV_SEED=1 node dist/modules/admin-users/dev-seed.js
import { PrismaService } from "../../prisma/prisma.service";

const TEAMS = ["Seed Engineering", "Seed Sales", "Seed Support"];
const NAMES = "Amina Bilal Chitra Daniel Esha Farhan Gita Hasan Ines Jamal Kiran Lina".split(" ");

async function seed(prisma: PrismaService): Promise<void> {
  // Only what this script made: @seed.test users (their reports go with them) and the teams above.
  await prisma.user.deleteMany({ where: { email: { endsWith: "@seed.test" } } });
  await prisma.team.deleteMany({ where: { name: { in: TEAMS } } });

  const teams = await Promise.all(TEAMS.map((name) => prisma.team.create({ data: { name } })));
  for (const [i, name] of NAMES.entries()) {
    const reports = Array.from({ length: i % 4 }, (_, n) => ({
      type: "speech" as const,
      topicTitle: "Hometown",
      createdAt: new Date(Date.UTC(2026, 9 + n, i + 1)),
      durationSec: 90,
      xp: 10 * (n + 1) + i,
      ielts: Math.min(9, 3 + (i % 6) + n * 0.5),
      questions: { create: [{ position: 0, question: "Where are you from?", answered: true, durationSec: 90 }] },
    }));
    await prisma.user.create({
      data: {
        name: `${name} Seed`,
        email: `${name.toLowerCase()}@seed.test`,
        passwordHash: "!", // cannot be used to log in
        teamId: teams[i % 4]?.id, // every fourth learner has no team
        reports: { create: reports },
      },
    });
  }
  process.stdout.write(`Seeded ${teams.length} teams and ${NAMES.length} learners.\n`);
}

async function main(): Promise<void> {
  if (process.env.ALLOW_DEV_SEED !== "1") throw new Error("Refusing to seed: set ALLOW_DEV_SEED=1.");
  const prisma = new PrismaService();
  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
