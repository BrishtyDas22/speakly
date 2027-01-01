// One row of the admin Users table, and its search, filters and sort (SRS FR-5.7..5.12).
import type { Cefr } from "./types";

export type UserStatus = "invited" | "expired" | "active" | "deactivated";

export const STATUS_TONES = { invited: "blue", expired: "amber", active: "green", deactivated: "red" } as const;

export const STATUS_LABELS: Record<UserStatus, string> = {
  invited: "Invited",
  expired: "Expired",
  active: "Active",
  deactivated: "Deactivated",
};

export const NO_USER = "This user no longer exists.";

/** null in a learning field means "—". */
export interface UserListRow {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: UserStatus;
  team: { id: string; name: string } | null;
  previousLevel: Cefr | null;
  level: Cefr | null;
  joinedAt: string; // ISO date
  activities: number | null;
  xp: number | null;
  lastActive: string | null; // ISO date
}

/** `team` is "all", "none" or a team id. */
export interface UserFilters {
  q: string;
  team: string;
  status: "all" | UserStatus;
}

export type SortKey = "name" | "team" | "previousLevel" | "level" | "joinedAt" | "activities" | "xp" | "lastActive";
export interface Sort {
  key: SortKey;
  dir: 1 | -1;
}
export const DEFAULT_SORT: Sort = { key: "xp", dir: -1 };

const VALUE: Record<SortKey, (r: UserListRow) => string | number | null> = {
  name: (r) => r.name ?? r.email,
  team: (r) => r.team?.name ?? null,
  previousLevel: (r) => r.previousLevel, // CEFR names sort in level order
  level: (r) => r.level,
  joinedAt: (r) => r.joinedAt,
  activities: (r) => r.activities,
  xp: (r) => r.xp,
  lastActive: (r) => r.lastActive,
};

export function filterAndSort(rows: UserListRow[], { q, team, status }: UserFilters, sort: Sort): UserListRow[] {
  const term = q.trim().toLowerCase();
  return rows
    .filter(
      (r) =>
        (r.name?.toLowerCase().includes(term) || r.email.toLowerCase().includes(term)) &&
        (team === "all" || (team === "none" ? !r.team : r.team?.id === team)) &&
        (status === "all" || r.status === status),
    )
    .sort((a, b) => {
      const x = VALUE[sort.key](a);
      const y = VALUE[sort.key](b);
      if (x === null || y === null) return Number(x === null) - Number(y === null); // empty last, either direction
      return (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * sort.dir;
    });
}
