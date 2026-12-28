import type { Cefr } from "../../generated/prisma/client";
import { inviteExpired } from "../auth/auth.service";
import { ieltsToCefr } from "./level";

export type TeamRef = { id: string; name: string };

export type UserRow = {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: "invited" | "expired" | "active" | "deactivated"; // `expired` is worked out on read, never stored
  team: TeamRef | null;
  level: { cefr: Cefr; ielts: number } | null;
  improvement: number | null;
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
  reports: { createdAt: Date; xp: number; ielts: number | null; level: Cefr | null }[]; // oldest first
};

export function toUserRow(u: Learner, now = new Date()): UserRow {
  const scored = u.reports.filter((r) => r.ielts !== null);
  const first = scored[0];
  const latest = scored.at(-1);
  return {
    // Field by field, so a column like inviteTokenHash can never reach the response.
    id: u.id,
    name: u.name || null, // an invited person has no name yet
    email: u.email,
    avatarColor: u.avatarColor,
    status: u.status === "invited" && inviteExpired(u.invitedAt!, now) ? "expired" : u.status,
    team: u.team,
    level: latest ? { cefr: latest.level ?? ieltsToCefr(latest.ielts!), ielts: latest.ielts! } : null,
    improvement: latest ? Math.round((latest.ielts! - first.ielts!) * 10) / 10 : null,
    activities: u.reports.length,
    xp: u.reports.reduce((sum, r) => sum + r.xp, 0),
    lastActive: u.reports.at(-1)?.createdAt.toISOString() ?? null,
  };
}
