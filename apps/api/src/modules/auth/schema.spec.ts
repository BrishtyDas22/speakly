import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

// Real-database test: runs only when DATABASE_URL_TEST points at a throwaway database.
const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

suite("auth schema", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const run = Date.now().toString(36);
  const emails = [`a.${run}@t.test`, `boss1.${run}@t.test`, `boss2.${run}@t.test`];
  const teams = [`Alpha ${run}`];

  afterAll(async () => {
    // Delete only what this run created.
    await prisma.user.deleteMany({ where: { email: { in: emails.flatMap((e) => [e, e.toUpperCase()]) } } });
    await prisma.team.deleteMany({ where: { name: { in: teams.flatMap((n) => [n, n.toUpperCase()]) } } });
    await prisma.$disconnect();
  });

  it("email is unique ignoring case", async () => {
    await prisma.user.create({ data: { email: emails[0] } });
    await expect(prisma.user.create({ data: { email: emails[0].toUpperCase() } })).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("team name is unique ignoring case", async () => {
    await prisma.team.create({ data: { name: teams[0] } });
    await expect(prisma.team.create({ data: { name: teams[0].toUpperCase() } })).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("allows only one admin", async () => {
    await prisma.user.create({ data: { email: emails[1], role: "admin" } });
    await expect(prisma.user.create({ data: { email: emails[2], role: "admin" } })).rejects.toMatchObject({
      code: "P2002",
    });
  });
});
