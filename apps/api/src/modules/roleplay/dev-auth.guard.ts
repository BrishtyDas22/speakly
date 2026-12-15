import { CanActivate, ExecutionContext, HttpStatus, Injectable, createParamDecorator } from "@nestjs/common";
import type { Request } from "express";
import { PrismaService } from "./prisma.service";
import { RoleplayException } from "./roleplay.errors";
import type { CurrentUserInfo } from "./roleplay.types";

type RequestWithUser = Request & { user?: CurrentUserInfo };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * TODO(auth): TEMPORARY, development only. The login part is not built yet (the owner is not decided).
 *
 * Until it is, the frontend names the learner in the `x-dev-user-email` header (or `?devUser=` for
 * <audio> tags) and this guard creates that user on first use. Anyone who sends that header becomes that
 * user, so the guard FAILS CLOSED: it refuses unless ALLOW_DEV_AUTH=1 is set (like ALLOW_DEV_SEED in
 * admin-users), and it always refuses when NODE_ENV is "production". Never set ALLOW_DEV_AUTH on a server.
 * When real auth exists, replace this guard with the JWT guard and read the user id from the token.
 */
@Injectable()
export class DevAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (process.env.NODE_ENV === "production" || process.env.ALLOW_DEV_AUTH !== "1") {
      throw new RoleplayException("UNAUTHORIZED", "Login is not available yet.", HttpStatus.UNAUTHORIZED);
    }
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const header = req.headers["x-dev-user-email"];
    const raw =
      (Array.isArray(header) ? header[0] : header) ?? (typeof req.query.devUser === "string" ? req.query.devUser : "");
    const email = raw.trim().toLowerCase();
    if (!EMAIL.test(email)) {
      throw new RoleplayException(
        "UNAUTHORIZED",
        "Missing or invalid x-dev-user-email header.",
        HttpStatus.UNAUTHORIZED,
      );
    }
    const user = await this.prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name: email.split("@")[0], passwordHash: "dev-user-no-login" },
      select: { id: true, email: true },
    });
    req.user = user;
    return true;
  }
}

/** The logged-in learner: `@CurrentUser() user`. */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): CurrentUserInfo => {
  return ctx.switchToHttp().getRequest<RequestWithUser>().user as CurrentUserInfo;
});
