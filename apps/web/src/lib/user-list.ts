// One row of the admin Users table, and its search, filters and sort (SRS FR-5.7..5.12).
import type { Cefr } from "./types";

export type UserStatus = "invited" | "expired" | "active" | "deactivated";

export const STATUS_LABELS: Record<UserStatus, string> = {
  invited: "Invited",
  expired: "Invitation expired",
  active: "Active",
  deactivated: "Deactivated",
};

export const STATUS_TONES = { invited: "sky", expired: "neutral", active: "green", deactivated: "red" } as const;

export const NO_USER = "This user no longer exists.";

export type UserAction = "resend" | "team" | "revoke" | "deactivate" | "reactivate";

export const ACTION_LABELS: Record<UserAction, string> = {
  resend: "Resend invite",
  team: "Change team",
  revoke: "Revoke invite",
  deactivate: "Deactivate",
  reactivate: "Reactivate",
};

/** What the row menu and the detail page offer, in this order (SRS 3.6). */
export const ACTIONS_BY_STATUS: Record<UserStatus, UserAction[]> = {
  invited: ["resend", "team", "revoke"],
  expired: ["resend", "team", "revoke"],
  active: ["team", "deactivate"],
  deactivated: ["reactivate", "team"],
};

/** null in a learning field means "—". */
export interface UserListRow {
  id: string;
  name: string | null;
  email: string;
  avatarColor: string;
  status: UserStatus;
  team: { id: string; name: string } | null;
  level: { cefr: Cefr; ielts: number } | null;
  improvement: number | null;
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

export type SortKey = "name" | "team" | "level" | "improvement" | "activities" | "xp" | "lastActive";
export interface Sort {
  key: SortKey;
  dir: 1 | -1;
}
export const DEFAULT_SORT: Sort = { key: "xp", dir: -1 };

const VALUE: Record<SortKey, (r: UserListRow) => string | number | null> = {
  name: (r) => r.name ?? r.email,
  team: (r) => r.team?.name ?? null,
  level: (r) => r.level?.ielts ?? null,
  improvement: (r) => r.improvement,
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
