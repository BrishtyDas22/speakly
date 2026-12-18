import { GRAMMAR_MODULES, grammarCourses } from "./grammar-library";

describe("grammar library (demo data)", () => {
  const lessons = GRAMMAR_MODULES.flatMap((m) => m.lessons);

  it("has 9 courses and 55 lessons, each with a valid YouTube id", () => {
    expect(GRAMMAR_MODULES).toHaveLength(9);
    expect(lessons).toHaveLength(55);
    for (const l of lessons) expect(l.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it("has no duplicate ids, so the seed can save every course and lesson", () => {
    const courses = grammarCourses();
    expect(new Set(courses.map((c) => c.id)).size).toBe(courses.length);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
  });

  it("gives every lesson a video, a written explanation, a fill-in-the-gaps exercise and one speaking topic with 3 questions, and credits the videos", () => {
    for (const c of grammarCourses()) {
      expect(c.description).toContain("learningenglish.voanews.com");
      for (const l of c.lessons) {
        expect(l.video.youtubeId).toHaveLength(11);
        expect(l.notes.length).toBeGreaterThan(40);
        expect(l.notes.length).toBeLessThanOrEqual(5000);
        expect(l.gapExercise?.match(/\[[^[\]|]+(?:\|[^[\]|]+)+\]/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
        expect(l.topics).toHaveLength(1);
        expect(l.topics[0].questions).toHaveLength(3);
      }
    }
  });
});
