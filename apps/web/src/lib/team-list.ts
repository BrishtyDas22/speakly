// Team cards, their figures, search and sort (SRS FR-8.2..8.6, DD-8..DD-11).
import { ieltsToCefr, roundBand } from "./level";
import type { Cefr } from "./types";
import type { UserListRow } from "./user-list";

export interface Team {
  id: string;
  name: string;
  description: string;
}

export interface TeamCard extends Team {
  members: UserListRow[]; // every status
  active: number;
  inactive: number;
  avg: { cefr: Cefr; ielts: number } | null; // null means "—"
  xp: number;
}

export type TeamSort = "name" | "members" | "level";

/** Figures count Active members only; a member with no score is left out of the average (BR-8, DD-10). */
export function teamCards(teams: Team[], users: UserListRow[]): TeamCard[] {
  return teams.map((team) => {
    const members = users.filter((u) => u.team?.id === team.id);
    const active = members.filter((u) => u.status === "active");
    const scores = active.flatMap((u) => (u.level ? [u.level.ielts] : []));
    const ielts = scores.length ? roundBand(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    return {
      ...team,
      members,
      active: active.length,
      inactive: members.length - active.length,
      avg: ielts === null ? null : { ielts, cefr: ieltsToCefr(ielts) },
      xp: active.reduce((sum, u) => sum + (u.xp ?? 0), 0),
    };
  });
}

export function searchAndSortTeams(cards: TeamCard[], q: string, sort: TeamSort): TeamCard[] {
  const term = q.trim().toLowerCase();
  const byName = (a: TeamCard, b: TeamCard) => a.name.localeCompare(b.name);
  return cards
    .filter((t) => t.name.toLowerCase().includes(term))
    .sort((a, b) => {
      if (sort === "members") return b.active - a.active || byName(a, b);
      if (sort === "level") return (b.avg?.ielts ?? -1) - (a.avg?.ielts ?? -1) || byName(a, b); // "—" last
      return byName(a, b);
    });
}
