import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request, Response } from "express";
import { ApiError } from "./auth.errors";
import { AuthService, type Role, type SessionUser } from "./auth.service";
import { OriginGuard } from "./origin.guard";
import { requestHeaders } from "./request-headers";

const ROLE_KEY = "auth:role";
type AuthedRequest = Request & { user?: SessionUser };

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const role = this.reflector.getAllAndOverride<Role>(ROLE_KEY, [context.getHandler(), context.getClass()]);
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const res = context.switchToHttp().getResponse<Response>();
    const user = await this.auth.getSessionUser(requestHeaders(req), (c) => res.append("set-cookie", c));
    if (!user) throw new ApiError("not_logged_in");
    if (user.role !== role) throw new ApiError("forbidden");
    req.user = user;
    return true;
  }
}

/** On a route or controller: 401 `not_logged_in` without a session, 403 `forbidden` for the other role. Also applies OriginGuard. */
export const RequireRole = (role: Role) =>
  applyDecorators(SetMetadata(ROLE_KEY, role), UseGuards(OriginGuard, RoleGuard));

/** The signed-in user, on a route that has `@RequireRole`. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): SessionUser => {
  return context.switchToHttp().getRequest<AuthedRequest>().user!;
});
