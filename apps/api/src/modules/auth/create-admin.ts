// Creates the one admin account. Run once: `pnpm --filter @speakly/api admin:create`
// with MANAGER_EMAIL, ADMIN_NAME and ADMIN_PASSWORD set. The password is never printed.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { emailError, nameError, newPasswordError } from "./validate";

async function main(prisma: PrismaService): Promise<string | null> {
  const email = (process.env.MANAGER_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? "").trim();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const bad = emailError(email) ?? nameError(name) ?? newPasswordError(password);
  if (bad) return `${bad} (set MANAGER_EMAIL, ADMIN_NAME and ADMIN_PASSWORD)`;
  if (await prisma.user.count({ where: { role: "admin" } })) return "An admin already exists.";
  if (await prisma.user.count({ where: { email } })) return "A user with this email already exists.";

  const id = randomUUID(); // Better Auth needs the credential account's accountId to be the user's id
  const authAccounts = {
    create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) },
  };
  await prisma.user.create({ data: { id, email, name, role: "admin", joinedAt: new Date(), authAccounts } });
  return null;
}

const prisma = new PrismaService();
main(prisma)
  .then((error) => {
    process.stdout.write(`${error ?? "Admin created."}\n`);
    process.exitCode = error ? 1 : 0;
  })
  .catch((e: unknown) => {
    process.stdout.write(`Failed: ${e instanceof Error ? e.message : "unknown error"}\n`);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
