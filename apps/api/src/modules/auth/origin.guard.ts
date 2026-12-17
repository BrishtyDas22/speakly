import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { ApiError } from "./auth.errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Requests that change data must come from our own web app: a cookie alone is not proof of that. */
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (req.headers.origin !== (process.env.WEB_ORIGIN ?? "http://localhost:3000")) throw new ApiError("forbidden");
    return true;
  }
}
