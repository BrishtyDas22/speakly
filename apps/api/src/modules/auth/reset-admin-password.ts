// Sets a new password for the admin and signs them out everywhere.
// `pnpm --filter @speakly/api admin:reset-password` with ADMIN_PASSWORD set. The password is never printed.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { newPasswordError } from "./validate";

async function main(prisma: PrismaService): Promise<string | null> {
  const password = process.env.ADMIN_PASSWORD ?? "";
  const bad = newPasswordError(password);
  if (bad) return `${bad} (set ADMIN_PASSWORD)`;
  const admin = await prisma.user.findFirst({ where: { role: "admin" } });
  if (!admin) return "There is no admin. Run admin:create first.";

  const hash = await hashPassword(password);
  const account = await prisma.authAccount.findFirst({ where: { userId: admin.id, providerId: "credential" } });
  await prisma.$transaction([
    account
      ? prisma.authAccount.update({ where: { id: account.id }, data: { password: hash } })
      : prisma.authAccount.create({
          data: { id: randomUUID(), userId: admin.id, providerId: "credential", accountId: admin.id, password: hash },
        }),
    prisma.authSession.deleteMany({ where: { userId: admin.id } }),
    prisma.authVerification.deleteMany({ where: { value: admin.id } }), // reset links sent earlier
  ]);
  return null;
}

const prisma = new PrismaService();
main(prisma)
  .then((error) => {
    process.stdout.write(`${error ?? "Admin password changed."}\n`);
    process.exitCode = error ? 1 : 0;
  })
  .catch((e: unknown) => {
    process.stdout.write(`Failed: ${e instanceof Error ? e.message : "unknown error"}\n`);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
