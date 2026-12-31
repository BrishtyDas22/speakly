import { createHash } from "node:crypto";
import { Logger } from "@nestjs/common";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import type { PrismaService } from "../../prisma/prisma.service";
import { resetEmail, type SendEmail } from "./email";

/** How reset links are stored: a copy of the database holds no usable link. Our `checkReset` uses the same function. */
export const hashIdentifier = (identifier: string) => createHash("sha256").update(identifier).digest("base64url");

/**
 * Better Auth on our database. No HTTP route is mounted: only AuthService calls it,
 * so the rules there cannot be bypassed.
 */
export function createAuth(prisma: PrismaService, opts: { secret: string; webOrigin: string; sendEmail: SendEmail }) {
  return betterAuth({
    secret: opts.secret,
    baseURL: opts.webOrigin,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      // Better Auth deletes only the link that was used: cancel this user's other reset links too.
      onPasswordReset: async ({ user }) => {
        await prisma.authVerification.deleteMany({ where: { value: user.id } });
      },
      // Our own page, not Better Auth's `url`, which needs the HTTP route we don't mount.
      // Not awaited: waiting would make the answer slower when the account exists.
      sendResetPassword: ({ user, token }) => {
        opts
          .sendEmail(resetEmail(user.email, new URL(`/reset-password?token=${token}`, opts.webOrigin).href))
          .catch((e) => new Logger("Auth").error(`Reset email failed: ${e}`));
        return Promise.resolve();
      },
    },
    // Our table names; Better Auth's defaults would be session, account and verification.
    user: { modelName: "user" },
    session: { modelName: "authSession" },
    account: { modelName: "authAccount" },
    verification: {
      modelName: "authVerification",
      storeIdentifier: {
        default: "plain",
        overrides: { "reset-password:": { hash: (id) => Promise.resolve(hashIdentifier(id)) } },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
