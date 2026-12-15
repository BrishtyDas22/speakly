import type { Request } from "express";

/**
 * The request's headers for AuthService. `x-client-ip` is always set from the connection (`req.ip`, which
 * follows `trust proxy`), overwriting anything the caller sent: the rate limits depend on it.
 */
export function requestHeaders(req: Request): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(name, value);
  headers.set("x-client-ip", req.ip ?? "unknown");
  return headers;
}
