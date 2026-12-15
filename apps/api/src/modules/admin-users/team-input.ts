import { HttpException } from "@nestjs/common";

export type TeamInput = { name: string; description: string };

export function apiError(status: number, code: string, message: string, field?: keyof TeamInput): HttpException {
  return new HttpException({ error: { code, message, field } }, status);
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function parseTeamInput(body: unknown): TeamInput {
  const raw = (body ?? {}) as Record<string, unknown>;
  const name = text(raw.name);
  const description = text(raw.description);
  if (name.length < 2 || name.length > 50) {
    throw apiError(400, "invalid_input", "Team name must be 2–50 characters.", "name");
  }
  if (description.length > 200) {
    throw apiError(400, "invalid_input", "Description must be 200 characters or fewer.", "description");
  }
  return { name, description };
}
