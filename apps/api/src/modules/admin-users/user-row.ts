import type { Cefr } from "../../generated/prisma/client";

export type TeamRef = { id: string; name: string };

export type UserRow = {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: "active"; // constant until the database has a status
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
  team: TeamRef | null;
  reports: { createdAt: Date; xp: number; ielts: number | null; level: Cefr | null }[]; // oldest first
};

// Same thresholds as ieltsToCefr in apps/web/src/lib/level.ts.
function ieltsToCefr(band: number): Cefr {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  return band >= 3 ? "A2" : "A1";
}

export function toUserRow(u: Learner): UserRow {
  const scored = u.reports.filter((r) => r.ielts !== null);
  const first = scored[0];
  const latest = scored.at(-1);
  return {
    // Field by field, so a column like passwordHash can never reach the response.
    id: u.id,
    name: u.name,
    email: u.email,
    avatarColor: u.avatarColor,
    status: "active",
    team: u.team,
    level: latest ? { cefr: latest.level ?? ieltsToCefr(latest.ielts!), ielts: latest.ielts! } : null,
    improvement: latest ? Math.round((latest.ielts! - first.ielts!) * 10) / 10 : null,
    activities: u.reports.length,
    xp: u.reports.reduce((sum, r) => sum + r.xp, 0),
    lastActive: u.reports.at(-1)?.createdAt.toISOString() ?? null,
  };
}
