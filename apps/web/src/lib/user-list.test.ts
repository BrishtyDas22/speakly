// Search, filters and sort of the admin Users table (SRS FR-5.7..5.12).
import { describe, expect, it } from "vitest";
import { DEFAULT_SORT, filterAndSort, type UserFilters, type UserListRow } from "./user-list";

const row = (over: Partial<UserListRow> & { id: string }): UserListRow => ({
  name: over.id,
  email: `${over.id}@x.com`,
  avatarColor: "#000",
  status: "active",
  team: null,
  previousLevel: null,
  level: null,
  joinedAt: "2026-01-01T00:00:00.000Z",
  activities: 0,
  xp: 0,
  lastActive: null,
  ...over,
});
const ALL: UserFilters = { q: "", team: "all", status: "all" };
const red = { id: "t1", name: "Red" };
const ids = (rows: UserListRow[]) => rows.map((r) => r.id);

describe("filterAndSort", () => {
  it("searches name or email, ignoring case, also when there is no name", () => {
    const rows = [row({ id: "a", name: "Maria Lopez" }), row({ id: "b", name: null, email: "New.Hire@acme.com" })];
    expect(ids(filterAndSort(rows, { ...ALL, q: " lopez " }, DEFAULT_SORT))).toEqual(["a"]);
    expect(ids(filterAndSort(rows, { ...ALL, q: "new.hire" }, DEFAULT_SORT))).toEqual(["b"]);
  });

  it("search and both filters must all match (TS-19)", () => {
    const rows = [
      row({ id: "match", email: "match@acme.com", status: "invited" }),
      row({ id: "wrongTeam", email: "w@acme.com", status: "invited", team: red }),
      row({ id: "wrongStatus", email: "s@acme.com" }),
      row({ id: "wrongEmail", status: "invited" }),
    ];
    expect(ids(filterAndSort(rows, { q: "acme", team: "none", status: "invited" }, DEFAULT_SORT))).toEqual(["match"]);
    expect(ids(filterAndSort(rows, { ...ALL, team: "t1" }, DEFAULT_SORT))).toEqual(["wrongTeam"]);
  });

  it("orders by Total XP high to low by default (FR-5.12)", () => {
    const rows = [row({ id: "low", xp: 5 }), row({ id: "none", xp: null }), row({ id: "high", xp: 50 })];
    expect(ids(filterAndSort(rows, ALL, DEFAULT_SORT))).toEqual(["high", "low", "none"]);
  });

  it("puts empty values last in both directions (A-4)", () => {
    const rows = [
      row({ id: "empty" }),
      row({ id: "b", team: { id: "2", name: "Blue" }, previousLevel: "A2" }),
      row({ id: "r", team: red, previousLevel: "B1" }),
    ];
    expect(ids(filterAndSort(rows, ALL, { key: "team", dir: 1 }))).toEqual(["b", "r", "empty"]);
    expect(ids(filterAndSort(rows, ALL, { key: "team", dir: -1 }))).toEqual(["r", "b", "empty"]);
    expect(ids(filterAndSort(rows, ALL, { key: "previousLevel", dir: 1 }))).toEqual(["b", "r", "empty"]);
    expect(ids(filterAndSort(rows, ALL, { key: "previousLevel", dir: -1 }))).toEqual(["r", "b", "empty"]);
  });

  it("sorts the User column by email when there is no name", () => {
    const rows = [
      row({ id: "z", name: "Zed" }),
      row({ id: "m", name: null, email: "mia@x.com" }),
      row({ id: "a", name: "amy" }),
    ];
    expect(ids(filterAndSort(rows, ALL, { key: "name", dir: 1 }))).toEqual(["a", "m", "z"]);
  });
});
