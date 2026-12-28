import { BadRequestException } from "@nestjs/common";
import type { PrismaService } from "../../../prisma/prisma.service";
import type { CourseDto, CourseInput, LessonDto } from "../course-shapes";
import type { CoursesService } from "../courses.service";
import { AI_RULES } from "./ai-rules";
import {
  cleanWords,
  fallbackLibraryPlan,
  fallbackWordsPlan,
  parseLibraryPlan,
  parseLibraryRequest,
  parseWordsPlan,
} from "./course-ai";
import { CourseAiService } from "./course-ai.service";
import type { JsonModel } from "./gemini-client";

const TEN = [
  "airport",
  "passport",
  "luggage",
  "ticket",
  "journey",
  "destination",
  "delay",
  "reservation",
  "souvenir",
  "itinerary",
];

const lesson = (id: string, title: string): LessonDto => ({
  id,
  title,
  notes: `Notes for ${title}`,
  topics: [{ id: `${id}-t`, title: `Practise: ${title}`, questions: ["Q1", "Q2", "Q3"] }],
  video: { youtubeId: "abcdefghijk", title },
  gapExercise: "He [plays|play] football.",
});

const goodWordsPlan = (words: string[]) => ({
  name: "Travel talk",
  description: "Words for trips.",
  lessons: [
    { title: "At the airport", notes: "Use these words.", words: words.slice(0, 6), questions: ["a", "b", "c"] },
    { title: "On the trip", notes: "Use these words.", words: words.slice(6), questions: ["a", "b", "c"] },
  ],
});

describe("cleanWords (exactly 10 different words)", () => {
  it("accepts 10 words and trims them", () => {
    expect(cleanWords(TEN.map((w) => `  ${w} `))).toEqual(TEN);
  });
  it("rejects 9 words", () => expect(() => cleanWords(TEN.slice(1))).toThrow(BadRequestException));
  it("rejects 11 words", () => expect(() => cleanWords([...TEN, "visa"])).toThrow(BadRequestException));
  it("counts a repeat (any case) once, so 10 with a repeat is not enough", () => {
    expect(() => cleanWords([...TEN.slice(0, 9), "AIRPORT"])).toThrow(BadRequestException);
  });
  it("rejects a list that is not text", () => {
    expect(() => cleanWords("airport")).toThrow(BadRequestException);
    expect(() => cleanWords([...TEN.slice(1), 5])).toThrow(BadRequestException);
  });
  it("rejects symbols and very long words", () => {
    expect(() => cleanWords([...TEN.slice(1), "<script>"])).toThrow(BadRequestException);
    expect(() => cleanWords([...TEN.slice(1), "a".repeat(41)])).toThrow(BadRequestException);
  });
});

describe("parseWordsPlan (the AI may not add or drop a word)", () => {
  it("accepts a plan that uses every word once", () => {
    const plan = parseWordsPlan(goodWordsPlan(TEN), TEN);
    expect(plan?.lessons.flatMap((l) => l.words).sort()).toEqual([...TEN].sort());
  });
  it("keeps the learner's spelling, not the AI's", () => {
    const plan = parseWordsPlan(goodWordsPlan(TEN.map((w) => w.toUpperCase())), TEN);
    expect(plan?.lessons[0].words[0]).toBe("airport");
  });
  it("rejects a plan with a word the learner did not give", () => {
    const raw = goodWordsPlan(TEN);
    raw.lessons[1].words[0] = "visa";
    expect(parseWordsPlan(raw, TEN)).toBeNull();
  });
  it("rejects a plan that leaves a word out", () => {
    const raw = goodWordsPlan(TEN);
    raw.lessons[1].words.pop();
    expect(parseWordsPlan(raw, TEN)).toBeNull();
  });
  it("rejects a plan that uses a word twice", () => {
    const raw = goodWordsPlan(TEN);
    raw.lessons[1].words[0] = "airport";
    expect(parseWordsPlan(raw, TEN)).toBeNull();
  });
  it("rejects a lesson without exactly 3 questions", () => {
    const raw = goodWordsPlan(TEN);
    raw.lessons[0].questions = ["only one"];
    expect(parseWordsPlan(raw, TEN)).toBeNull();
  });
  it("rejects nonsense", () => {
    expect(parseWordsPlan(null, TEN)).toBeNull();
    expect(parseWordsPlan({ name: "x" }, TEN)).toBeNull();
  });
  it("the fallback plan also holds exactly the words", () => {
    expect(parseWordsPlan(fallbackWordsPlan(TEN), TEN)).not.toBeNull();
  });
});

describe("library plan (only existing lessons)", () => {
  const lessons = [lesson("a1", "A or An"), lesson("a2", "The Definite Article"), lesson("a3", "No Article")];
  const ids = lessons.map((l) => l.id);

  it("accepts known ids", () => {
    expect(parseLibraryPlan({ name: "n", description: "d", lessonIds: ["a2", "a1"] }, ids)?.lessonIds).toEqual([
      "a2",
      "a1",
    ]);
  });
  it("rejects an invented lesson id", () => {
    expect(parseLibraryPlan({ name: "n", description: "d", lessonIds: ["a1", "zzz"] }, ids)).toBeNull();
  });
  it("rejects a repeated id and an empty list", () => {
    expect(parseLibraryPlan({ name: "n", description: "d", lessonIds: ["a1", "a1"] }, ids)).toBeNull();
    expect(parseLibraryPlan({ name: "n", description: "d", lessonIds: [] }, ids)).toBeNull();
  });
  it("request needs kind article or tense", () => {
    expect(parseLibraryRequest({ kind: "tense", topic: " past  " })).toEqual({ kind: "tense", topic: "past" });
    expect(() => parseLibraryRequest({ kind: "noun" })).toThrow(BadRequestException);
    expect(() => parseLibraryRequest({ kind: "article", topic: "x".repeat(81) })).toThrow(BadRequestException);
  });
  it("the fallback prefers lessons that fit the topic", () => {
    expect(fallbackLibraryPlan("article", "definite", lessons).lessonIds).toEqual(["a2"]);
    expect(fallbackLibraryPlan("article", "", lessons).lessonIds).toEqual(ids);
  });
});

describe("CourseAiService", () => {
  const created: CourseInput[] = [];
  const createdBy: (string | undefined)[] = [];
  const assigned: [string, string[]][] = [];
  /** Fake database: only the rate-limit counter is used. `count` is how many tries the learner has made after this one. */
  const db = (count = 1) =>
    ({
      $queryRaw: () => Promise.resolve([{ count }]),
      authRateLimit: { deleteMany: () => Promise.resolve({ count: 0 }) }, // the counter now cleans old rows 1 call in 50
    }) as unknown as PrismaService;
  const library = [
    { courseId: "g-articles", courseName: "Grammar: Articles", lesson: lesson("a1", "A or An") },
    { courseId: "g-articles", courseName: "Grammar: Articles", lesson: lesson("a2", "The Definite Article") },
    { courseId: "g-tenses", courseName: "Grammar: Tenses", lesson: lesson("t1", "Simple Present") },
    { courseId: "g-pronouns", courseName: "Grammar: Pronouns", lesson: lesson("p1", "I and Me") },
  ];
  const courses = {
    lessonLibrary: () => Promise.resolve(library),
    create: (input: CourseInput, by?: string) => {
      created.push(input);
      createdBy.push(by);
      return Promise.resolve({ id: "new-course", name: input.name, assignedUserIds: [] } as unknown as CourseDto);
    },
    assign: (id: string, userIds: string[]) => {
      assigned.push([id, userIds]);
      return Promise.resolve(1);
    },
  } as unknown as CoursesService;
  const model = (answers: unknown[]): JsonModel & { calls: number } => {
    const m = {
      calls: 0,
      generateJson: () => {
        const a = answers[Math.min(m.calls, answers.length - 1)];
        m.calls += 1;
        return Promise.resolve(a);
      },
    };
    return m;
  };
  beforeEach(() => {
    created.length = 0;
    createdBy.length = 0;
    assigned.length = 0;
  });

  it("builds a course from exactly the learner's words and gives it to that learner", async () => {
    const ai = new CourseAiService(courses, db(), model([goodWordsPlan(TEN)]));
    const course = await ai.fromWords("u1", { words: TEN });
    expect(created[0].builtWith).toBe("ai");
    expect(created[0].lessons.flatMap((l) => l.words ?? []).sort()).toEqual([...TEN].sort());
    expect(assigned).toEqual([["new-course", ["u1"]]]);
    expect(course.assignedUserIds).toEqual(["u1"]);
  });

  it("asks again once when the AI breaks the rule, then accepts a good plan", async () => {
    const bad = goodWordsPlan(TEN);
    bad.lessons[1].words.pop();
    const m = model([bad, goodWordsPlan(TEN)]);
    await new CourseAiService(courses, db(), m).fromWords("u1", { words: TEN });
    expect(m.calls).toBe(2);
    expect(created[0].lessons.flatMap((l) => l.words ?? [])).toHaveLength(10);
  });

  it("falls back to one lesson with the 10 words when the AI keeps breaking the rule", async () => {
    const bad = goodWordsPlan(TEN);
    bad.lessons[0].words.push("visa");
    await new CourseAiService(courses, db(), model([bad])).fromWords("u1", { words: TEN });
    expect(created[0].lessons).toHaveLength(1);
    expect(created[0].lessons[0].words).toEqual(TEN);
  });

  it("refuses wrong word counts before asking the AI", async () => {
    const m = model([goodWordsPlan(TEN)]);
    await expect(new CourseAiService(courses, db(), m).fromWords("u1", { words: TEN.slice(1) })).rejects.toThrow(
      BadRequestException,
    );
    expect(m.calls).toBe(0);
  });

  it("builds a tense course only from tense lessons, copying their video and notes", async () => {
    const ai = new CourseAiService(courses, db(), model([{ name: "Present", description: "d", lessonIds: ["t1"] }]));
    await ai.fromLibrary("u1", { kind: "tense", topic: "present" });
    expect(created[0].lessons).toHaveLength(1);
    expect(created[0].lessons[0]).toMatchObject({
      title: "Simple Present",
      video: { youtubeId: "abcdefghijk" },
      notes: "Notes for Simple Present",
    });
    expect(created[0].lessons[0]).not.toHaveProperty("id");
  });

  it("ignores a lesson id from another course (a pronoun lesson in an article course)", async () => {
    const ai = new CourseAiService(courses, db(), model([{ name: "n", description: "d", lessonIds: ["a1", "p1"] }]));
    await ai.fromLibrary("u1", { kind: "article" });
    expect(created[0].lessons.map((l) => l.title)).toEqual(["A or An", "The Definite Article"]);
  });

  it("saves the course as made by the learner, so it stays out of the admin list", async () => {
    await new CourseAiService(courses, db(), model([goodWordsPlan(TEN)])).fromWords("u1", { words: TEN });
    expect(createdBy).toEqual(["u1"]);
  });

  it("allows the 5th try in an hour and refuses the 6th before asking the AI", async () => {
    const m = model([goodWordsPlan(TEN)]);
    await new CourseAiService(courses, db(AI_RULES.limits.coursesPerWindow), m).fromWords("u1", { words: TEN });
    expect(m.calls).toBe(1);

    const blocked = model([goodWordsPlan(TEN)]);
    const ai = new CourseAiService(courses, db(AI_RULES.limits.coursesPerWindow + 1), blocked);
    await expect(ai.fromWords("u1", { words: TEN })).rejects.toMatchObject({ status: 429 });
    await expect(ai.fromLibrary("u1", { kind: "tense" })).rejects.toMatchObject({ status: 429 });
    expect(blocked.calls).toBe(0);
    expect(created).toHaveLength(1);
  });

  it("does not count a wrong request against the limit", async () => {
    let counted = 0;
    const counting = {
      $queryRaw: () => {
        counted += 1;
        return Promise.resolve([{ count: 1 }]);
      },
      authRateLimit: { deleteMany: () => Promise.resolve({ count: 0 }) },
    } as unknown as PrismaService;
    const ai = new CourseAiService(courses, counting, model([goodWordsPlan(TEN)]));
    await expect(ai.fromWords("u1", { words: TEN.slice(1) })).rejects.toThrow(BadRequestException);
    await expect(ai.fromLibrary("u1", { kind: "noun" })).rejects.toThrow(BadRequestException);
    expect(counted).toBe(0);
  });
});
