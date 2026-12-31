import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB_ROLES, roleTargetOf } from "./job-roles";
import { ROLE_TOPICS, topicsForRole } from "./mock/role-content";

describe("job roles", () => {
  it("matches the api's list of role ids", () => {
    const api = readFileSync(new URL("../../../api/src/modules/auth/job-roles.ts", import.meta.url), "utf8");
    const list = api.slice(api.indexOf("JOB_ROLE_IDS"));
    const ids = [...list.matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
    expect(ids.sort()).toEqual(JOB_ROLES.map((r) => r.id).sort());
  });

  it("gives every role topics on each of its tabs", () => {
    for (const role of JOB_ROLES) {
      const categories = new Set(topicsForRole(role.id).map((t) => t.category));
      expect([...categories].sort()).toEqual(["fluency", "grammar", "pronunciation", "vocabulary"]);
    }
  });

  it("gives every role 20 topics on each tab, with no question twice", () => {
    for (const role of JOB_ROLES) {
      for (const category of ["fluency", "grammar", "vocabulary", "pronunciation"] as const) {
        const topics = topicsForRole(role.id).filter((t) => t.category === category);
        const questions = topics.flatMap((t) => t.questions);
        expect(topics, role.id).toHaveLength(20);
        expect(new Set(questions).size, role.id).toBe(questions.length);
      }
    }
  });

  it("keeps role topics inside what the api accepts", () => {
    expect(new Set(ROLE_TOPICS.map((t) => t.id)).size).toBe(ROLE_TOPICS.length);
    for (const topic of ROLE_TOPICS) {
      expect(topic.questions.length).toBeLessThanOrEqual(10);
      expect(topic.questions.join(" ").length).toBeLessThanOrEqual(1500);
      for (const line of topic.questions) expect(line).toMatch(/[.?]$/);
    }
  });

  it("builds the target of a role", () => {
    expect(roleTargetOf("business-analyst")).toEqual({
      role: "Business Analyst",
      level: "Advanced",
      fluencyBand: 7,
      pronunciation: 85,
    });
    expect(roleTargetOf("unknown")).toBeUndefined();
  });
});
