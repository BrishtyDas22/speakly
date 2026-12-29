import { describe, expect, it } from "vitest";
import { mergeReports } from "./report-sync";
import type { Report } from "./types";

const report = (id: string, date: string, extra: Partial<Report> = {}) => ({ id, date, ...extra }) as Report;

describe("mergeReports", () => {
  it("takes the server copy, keeps local-only reports and local coaching", () => {
    const coaching = { answered: [true], tips: [], answers: [] };
    const merged = mergeReports(
      [report("r_a", "2", { topic: "old", coaching }), report("r_role", "1")],
      [report("r_a", "2", { topic: "new" }), report("r_b", "3")],
    );

    expect(merged.map((r) => r.id)).toEqual(["r_role", "r_a", "r_b"]);
    expect(merged[1]).toMatchObject({ topic: "new", coaching });
  });
});
