import type { PrismaService } from "../../prisma/prisma.service";

// Per email and per IP, 5 tries per 15 minutes unless told otherwise.
// Counted in the database in one statement, so parallel requests cannot slip past.

/** Count one attempt against every key. False when any key is over the limit. */
export async function allowAttempt(prisma: PrismaService, keys: string[], limit = 5, minutes = 15): Promise<boolean> {
  let allowed = true;
  for (const key of keys) {
    const [row] = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "AuthRateLimit" AS r ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + make_interval(mins => ${minutes}::int))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN r."resetAt" <= now() THEN 1 ELSE r."count" + 1 END,
        "resetAt" = CASE WHEN r."resetAt" <= now() THEN excluded."resetAt" ELSE r."resetAt" END
      RETURNING "count"`;
    if (row.count > limit) allowed = false;
  }
  return allowed;
}

/** After a successful login: forget the email's count and give the IP its attempt back. */
export async function forgiveAttempt(prisma: PrismaService, emailKey: string, ipKey: string) {
  await prisma.authRateLimit.deleteMany({ where: { key: emailKey } });
  await prisma.authRateLimit.updateMany({ where: { key: ipKey }, data: { count: { decrement: 1 } } });
}

/** The controller puts `req.ip` in `x-client-ip`, overwriting anything the caller sent. */
export const clientIp = (headers: Headers): string => headers.get("x-client-ip") || "unknown";
