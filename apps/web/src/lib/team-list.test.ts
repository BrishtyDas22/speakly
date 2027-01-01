// Team figures, search and sort (SRS FR-8.2..8.6, DD-8..DD-11, TS-29, TS-30).
import { describe, expect, it } from "vitest";
import { ieltsToCefr } from "./level";
import { searchAndSortTeams, teamCards } from "./team-list";
import type { UserListRow, UserStatus } from "./user-list";

const team = (id: string, name = id) => ({ id, name, description: "" });
const member = (teamId: string, status: UserStatus, ielts: number | null, xp: number | null): UserListRow => ({
  id: `${teamId}-${status}-${ielts}-${xp}`,
  name: null,
  email: "x@x.com",
  avatarColor: "#000",
  status,
  team: { id: teamId, name: teamId },
  previousLevel: null,
  level: ielts === null ? null : ieltsToCefr(ielts),
  joinedAt: "2026-01-01T00:00:00.000Z",
  activities: 0,
  xp,
  lastActive: null,
});

describe("teamCards", () => {
  it("counts Active members only, leaves unscored ones out of the average level", () => {
    const [t] = teamCards(
      [team("a")],
      [
        member("a", "active", 6, 10),
        member("a", "active", 6.5, 20), // both B2
        member("a", "active", null, 5), // not counted as 5.0
        member("a", "deactivated", 9, 999),
        member("a", "invited", null, null),
      ],
    );
    expect(t).toMatchObject({ active: 3, inactive: 2, avg: "B2", xp: 35 });
    expect(t.members).toHaveLength(5);
  });

  it("shows no average and 0 XP for an empty team or one with only inactive data", () => {
    const cards = teamCards([team("empty"), team("gone")], [member("gone", "deactivated", 7, 50)]);
    expect(cards[0]).toMatchObject({ active: 0, inactive: 0, avg: null, xp: 0 });
    expect(cards[1]).toMatchObject({ active: 0, inactive: 1, avg: null, xp: 0 });
  });
});

describe("searchAndSortTeams", () => {
  const cards = teamCards(
    [team("c", "Charlie"), team("a", "alpha"), team("b", "Bravo")],
    [member("b", "active", 7, 0), member("c", "active", 5, 0), member("c", "active", 5, 1)],
  );
  const names = (q: string, sort: "name" | "members" | "level") =>
    searchAndSortTeams(cards, q, sort).map((t) => t.name);

  it("sorts by name, by Active members, and by level with no average last", () => {
    expect(names("", "name")).toEqual(["alpha", "Bravo", "Charlie"]);
    expect(names("", "members")).toEqual(["Charlie", "Bravo", "alpha"]);
    expect(names("", "level")).toEqual(["Bravo", "Charlie", "alpha"]);
  });

  it("searches part of the name, ignoring case", () => {
    expect(names(" RAV ", "name")).toEqual(["Bravo"]);
    expect(names("zzz", "name")).toEqual([]);
  });
});
