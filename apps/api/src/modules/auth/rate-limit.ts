import type { PrismaService } from "../../prisma/prisma.service";

// Every counter has its own limit per window (15 minutes unless told otherwise).
// Counted in the database in one statement, so parallel requests cannot slip past.

/** One counter: its key and how many attempts the window allows. */
export type Check = readonly [key: string, limit: number];

/** Delete counters whose window is over. Run now and then, so the table does not grow without end. */
export const purgeExpired = (prisma: PrismaService) =>
  prisma.authRateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });

/**
 * Count one attempt against each counter in turn. False at the first one over its limit, and the rest are not
 * counted: put the narrowest first, or a refused caller still uses up the wider ones (someone else's email).
 */
export async function allowAttempt(prisma: PrismaService, checks: Check[], minutes = 15): Promise<boolean> {
  let allowed = true;
  for (const [key, limit] of checks) {
    const [row] = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "AuthRateLimit" AS r ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + make_interval(mins => ${minutes}::int))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN r."resetAt" <= now() THEN 1 ELSE r."count" + 1 END,
        "resetAt" = CASE WHEN r."resetAt" <= now() THEN excluded."resetAt" ELSE r."resetAt" END
      RETURNING "count"`;
    if (row.count > limit) {
      allowed = false;
      break;
    }
  }
  if (Math.random() < 0.02) await purgeExpired(prisma); // shortcut: no schedule, one call in 50 cleans up, add a cron if the table gets large
  return allowed;
}

/** After a successful login: forget the email's counts and give the IP its attempt back. */
export async function forgiveAttempt(prisma: PrismaService, emailKeys: string[], ipKey: string) {
  await prisma.authRateLimit.deleteMany({ where: { key: { in: emailKeys } } });
  await prisma.authRateLimit.updateMany({ where: { key: ipKey }, data: { count: { decrement: 1 } } });
}

/** The controller puts `req.ip` in `x-client-ip`, overwriting anything the caller sent. */
export const clientIp = (headers: Headers): string => headers.get("x-client-ip") || "unknown";
