import { describe, expect, it } from "vitest";
import { roleTargetOf } from "./job-roles";
import { roleVerdict } from "./role-target";
import type { Report } from "./types";

const pronunciation = (score: number) =>
  ({ category: "pronunciation", roleTarget: roleTargetOf("development"), pronunciation: { score } }) as Report;

describe("role verdict", () => {
  it("compares the pronunciation score with the role's target", () => {
    expect(roleVerdict(pronunciation(70))?.met).toBe(true);
    expect(roleVerdict(pronunciation(69))?.met).toBe(false);
  });

  it("says nothing about reports without a role", () => {
    expect(roleVerdict({ category: "pronunciation" } as Report)).toBeNull();
  });
});
