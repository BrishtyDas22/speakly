import { VOCABULARY_THEMES, vocabularyCourses } from "./vocabulary-library";

describe("vocabulary library (demo data)", () => {
  const courses = vocabularyCourses();

  it("has one course with 8 lessons of 10 different words each", () => {
    expect(courses).toHaveLength(1);
    expect(courses[0].lessons).toHaveLength(8);
    for (const l of courses[0].lessons) {
      expect(l.words).toHaveLength(10);
      expect(new Set(l.words.map((w) => w.toLowerCase())).size).toBe(10);
    }
    expect(VOCABULARY_THEMES).toHaveLength(8);
  });

  it("has no duplicate ids and gives every lesson one speaking topic with 3 questions", () => {
    const lessons = courses[0].lessons;
    const topicIds = lessons.flatMap((l) => l.topics.map((t) => t.id));
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
    expect(new Set(topicIds).size).toBe(topicIds.length);
    for (const l of lessons) {
      expect(l.topics).toHaveLength(1);
      expect(l.topics[0].questions).toHaveLength(3);
    }
  });
});
