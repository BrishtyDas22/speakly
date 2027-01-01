import type { Cefr } from "../../generated/prisma/client";
import { inviteExpired } from "../auth/auth.service";
import { levelOf } from "../first-assessment/scoring";
import { ieltsToCefr } from "./level";

export type TeamRef = { id: string; name: string };

export type UserRow = {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: "invited" | "expired" | "active" | "deactivated"; // `expired` is worked out on read, never stored
  team: TeamRef | null;
  /** The level the first assessment found. */
  previousLevel: Cefr | null;
  /** The level of the latest feedback: a report, a Role Play or, with nothing later, the first assessment. */
  level: Cefr | null;
  joinedAt: string; // ISO date
  activities: number | null;
  xp: number | null;
  lastActive: string | null; // ISO date
};

type Learner = {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: "invited" | "active" | "deactivated";
  invitedAt: Date | null;
  team: TeamRef | null;
  createdAt: Date;
  reports: { createdAt: Date; xp: number; ielts: number | null; level: Cefr | null }[]; // oldest first
  roleplaySessions: { createdAt: Date; report: unknown }[];
  firstAssessment: { result: unknown; completedAt: Date | null } | null;
};

/** A number inside a JSON column, or null. */
function scoreIn(json: unknown, key: string): number | null {
  const value = (json as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "number" ? value : null;
}

export function toUserRow(u: Learner, now = new Date()): UserRow {
  const assessed = scoreIn((u.firstAssessment?.result as { summary?: unknown } | null)?.summary, "score");
  const previousLevel = assessed === null ? null : levelOf(assessed);
  const feedback = [
    ...u.reports.map((r) => ({
      at: r.createdAt,
      level: r.level ?? (r.ielts === null ? null : ieltsToCefr(r.ielts)),
    })),
    ...u.roleplaySessions.map((s) => {
      const overall = scoreIn(s.report, "overall");
      return { at: s.createdAt, level: overall === null ? null : levelOf(overall) };
    }),
  ]
    .filter((f) => f.level !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  return {
    // Field by field, so a column like inviteTokenHash can never reach the response.
    id: u.id,
    name: u.name || null, // an invited person has no name yet
    email: u.email,
    avatarColor: u.avatarColor,
    status: u.status === "invited" && inviteExpired(u.invitedAt!, now) ? "expired" : u.status,
    team: u.team,
    previousLevel,
    level: feedback.at(-1)?.level ?? previousLevel,
    joinedAt: u.createdAt.toISOString(),
    activities: u.reports.length,
    xp: u.reports.reduce((sum, r) => sum + r.xp, 0),
    lastActive: u.reports.at(-1)?.createdAt.toISOString() ?? null,
  };
}
