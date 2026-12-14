import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

/** An error with a stable `code` the frontend can rely on: { "error": { "code", "message" } }. */
export class RoleplayException extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus,
  ) {
    super({ error: { code, message } }, status);
  }
}

const CODE_BY_STATUS: Record<number, string> = {
  400: "INVALID_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "AUDIO_TOO_LARGE",
  429: "RATE_LIMITED",
};

/** Gives every error of the Role Play routes the same shape, whatever threw it. */
@Catch()
export class RoleplayErrorFilter implements ExceptionFilter {
  private readonly log = new Logger("Roleplay");

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse() as {
        error?: { code: string; message: string };
        message?: string | string[];
      };
      if (body && typeof body === "object" && body.error) {
        res.status(status).json(body);
        return;
      }
      const message = Array.isArray(body?.message) ? body.message.join(", ") : (body?.message ?? exception.message);
      res.status(status).json({ error: { code: CODE_BY_STATUS[status] ?? "ERROR", message } });
      return;
    }

    // Unexpected: log the kind only (never learner text) and answer with a generic message.
    this.log.error(`unexpected error: ${exception instanceof Error ? exception.name : "unknown"}`);
    res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
  }
}
