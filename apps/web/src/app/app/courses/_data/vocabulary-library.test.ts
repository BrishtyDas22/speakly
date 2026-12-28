import { describe, expect, it } from "vitest";
import { VOCABULARY_THEMES, vocabularyCourses } from "./vocabulary-library";

describe("vocabulary library (demo data)", () => {
  const [course] = vocabularyCourses("2026-12-18T00:00:00.000Z");

  it("has one course with 8 lessons of 10 different words each", () => {
    expect(vocabularyCourses("2026-12-18T00:00:00.000Z")).toHaveLength(1);
    expect(course.lessons).toHaveLength(8);
    for (const l of course.lessons) {
      expect(l.words).toHaveLength(10);
      expect(new Set(l.words?.map((w) => w.toLowerCase())).size).toBe(10);
    }
  });

  it("gives every lesson one speaking topic with 3 questions and no duplicate ids", () => {
    const topicIds = course.lessons.flatMap((l) => l.topics.map((t) => t.id));
    expect(new Set(course.lessons.map((l) => l.id)).size).toBe(course.lessons.length);
    expect(new Set(topicIds).size).toBe(topicIds.length);
    for (const l of course.lessons) {
      expect(l.topics).toHaveLength(1);
      expect(l.topics[0].questions).toHaveLength(3);
    }
    expect(VOCABULARY_THEMES).toHaveLength(8);
  });

  it("puts all the words in the first question, so the speech page shows them, and gives no time", () => {
    for (const l of course.lessons) {
      const first = l.topics[0].questions[0];
      for (const w of l.words ?? []) expect(first).toContain(w);
      expect(first).not.toMatch(/minute|second/i);
    }
  });
});
