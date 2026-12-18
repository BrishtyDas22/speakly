import { describe, expect, it } from "vitest";
import { gapCount } from "../_components/gap-text";
import { GRAMMAR_MODULES, grammarCourses } from "./grammar-library";

describe("grammar library (demo data)", () => {
  const lessons = GRAMMAR_MODULES.flatMap((m) => m.lessons);
  const courses = grammarCourses("2026-12-15T00:00:00.000Z");

  it("has 9 courses and 55 lessons, each with a valid YouTube id", () => {
    expect(courses).toHaveLength(9);
    expect(lessons).toHaveLength(55);
    for (const l of lessons) expect(l.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it("has no duplicate course, lesson or topic ids", () => {
    const topicIds = courses.flatMap((c) => c.lessons.flatMap((l) => l.topics.map((t) => t.id)));
    expect(new Set(courses.map((c) => c.id)).size).toBe(courses.length);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
    expect(new Set(topicIds).size).toBe(topicIds.length);
  });

  it("gives every lesson a video, a written explanation, a fill-in-the-gaps exercise and one speaking topic with 3 questions, and credits the videos", () => {
    for (const c of courses) {
      expect(c.description).toContain("learningenglish.voanews.com");
      for (const l of c.lessons) {
        expect(l.video?.youtubeId).toHaveLength(11);
        expect(l.notes?.length ?? 0).toBeGreaterThan(40);
        expect(l.notes?.length ?? 0).toBeLessThanOrEqual(5000);
        expect(gapCount(l.gapExercise ?? "")).toBeGreaterThanOrEqual(2);
        expect(l.topics).toHaveLength(1);
        expect(l.topics[0].questions).toHaveLength(3);
      }
    }
  });
});
