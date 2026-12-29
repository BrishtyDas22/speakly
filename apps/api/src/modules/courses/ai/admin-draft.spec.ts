import { BadGatewayException, BadRequestException } from "@nestjs/common";
import type { PrismaService } from "../../../prisma/prisma.service";
import type { CoursesService } from "../courses.service";
import { maxLessonsFor, parseAdminAnswer, parseAdminRequest, type AdminDraft } from "./admin-draft";
import { AI_RULES } from "./ai-rules";
import { CourseAiService } from "./course-ai.service";
import type { JsonModel } from "./gemini-client";

const GAP = "She [plays|play] tennis. They [are|is] late. I [went|go] home.";

const topic = (extra: object = {}) => ({
  topicId: "",
  title: "Talking about it",
  questions: ["What do you think?", "Why is that?", "Can you give an example?"],
  ...extra,
});

const lesson = (extra: object = {}) => ({
  lessonId: "",
  title: "Present Simple",
  notes: "We use the present simple for habits. It is easy to learn.",
  gapExercise: GAP,
  words: [] as string[],
  topics: [topic()],
  ...extra,
});

const answer = (lessons: unknown[] = [lesson()], extra: object = {}) => ({
  reply: "Here is your course.",
  name: "Daily Habits",
  description: "A short course.",
  lessons,
  ...extra,
});

/** The draft on the admin's screen: lesson L1 has a video and topic T1. */
const previous = (): AdminDraft => ({
  id: "c1",
  name: "Old",
  description: "",
  lessons: [
    {
      id: "L1",
      title: "Old lesson",
      video: { youtubeId: "abcdefghijk", title: "Watch first" },
      notes: "Old notes",
      topics: [{ id: "T1", title: "Old topic", questions: ["q1", "q2"] }],
    },
  ],
});

describe("parseAdminRequest", () => {
  it("needs a message and accepts a first message without a draft", () => {
    expect(parseAdminRequest({ prompt: " Build a course " })).toEqual({ prompt: "Build a course", draft: null });
    expect(() => parseAdminRequest({ prompt: "  " })).toThrow(BadRequestException);
    expect(() => parseAdminRequest("hello")).toThrow(BadRequestException);
  });

  it("refuses a message that is too long", () => {
    const long = "x".repeat(AI_RULES.admin.maxPromptLength + 1);
    expect(() => parseAdminRequest({ prompt: long })).toThrow(BadRequestException);
  });

  it("checks the draft the browser sends", () => {
    const ok = parseAdminRequest({ prompt: "add a lesson", draft: previous() });
    expect(ok.draft?.lessons[0].video?.youtubeId).toBe("abcdefghijk");
    expect(() => parseAdminRequest({ prompt: "x", draft: { name: "n", lessons: "no" } })).toThrow(BadRequestException);
    expect(() => parseAdminRequest({ prompt: "x", draft: { name: "n", lessons: [{ id: 1 }] } })).toThrow(
      BadRequestException,
    );
  });
});

describe("parseAdminAnswer (the AI may only draft within the rules)", () => {
  it("turns a good answer into a draft with new ids for new lessons and topics", () => {
    const got = parseAdminAnswer(answer([lesson(), lesson({ title: "Past Simple" })]), null);
    expect(got?.reply).toBe("Here is your course.");
    expect(got?.draft.id).toBeUndefined();
    expect(got?.draft.lessons.map((l) => l.title)).toEqual(["Present Simple", "Past Simple"]);
    expect(got?.draft.lessons[0].id).toMatch(/^l_/);
    expect(got?.draft.lessons[0].topics[0].id).toMatch(/^t_/);
    expect(got?.draft.lessons[0].id).not.toBe(got?.draft.lessons[1].id);
  });

  it("keeps the ids and the video of a lesson that was already there", () => {
    const got = parseAdminAnswer(
      answer([lesson({ lessonId: "L1", title: "Renamed", topics: [topic({ topicId: "T1" })] })]),
      previous(),
    );
    expect(got?.draft.id).toBe("c1");
    expect(got?.draft.lessons[0]).toMatchObject({ id: "L1", title: "Renamed", video: { youtubeId: "abcdefghijk" } });
    expect(got?.draft.lessons[0].topics[0].id).toBe("T1");
  });

  it("never gives a video to a new lesson and does not trust unknown ids", () => {
    const got = parseAdminAnswer(
      answer([
        lesson({ lessonId: "invented", topics: [topic({ topicId: "T1" })], video: { youtubeId: "zzzzzzzzzzz" } }),
      ]),
      previous(),
    );
    expect(got?.draft.lessons[0].id).toMatch(/^l_/);
    expect(got?.draft.lessons[0]).not.toHaveProperty("video");
    expect(got?.draft.lessons[0].topics[0].id).toMatch(/^t_/); // T1 belongs to lesson L1, not this one
  });

  it("uses an old lesson id only once", () => {
    const got = parseAdminAnswer(answer([lesson({ lessonId: "L1" }), lesson({ lessonId: "L1" })]), previous());
    const ids = got?.draft.lessons.map((l) => l.id);
    expect(ids?.[0]).toBe("L1");
    expect(ids?.[1]).toMatch(/^l_/);
  });

  it("keeps word practice only when it is exactly 10 different words", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `word${String.fromCharCode(97 + i)}`);
    expect(parseAdminAnswer(answer([lesson({ words: ten })]), null)?.draft.lessons[0].words).toEqual(ten);
    expect(parseAdminAnswer(answer([lesson({ words: ten.slice(1) })]), null)?.draft.lessons[0]).not.toHaveProperty(
      "words",
    );
    expect(
      parseAdminAnswer(answer([lesson({ words: [...ten.slice(0, 9), "WORDA"] })]), null)?.draft.lessons[0],
    ).not.toHaveProperty("words");
  });

  describe("lesson limit", () => {
    const longDraft = (n: number) => ({
      ...previous(),
      lessons: Array.from({ length: n }, (_, i) => ({ ...previous().lessons[0], id: `L${i}`, topics: [] })),
    });
    const keep = (n: number) => Array.from({ length: n }, (_, i) => lesson({ lessonId: `L${i}` }));

    it("lets an existing course of 8 lessons get a 9th", () => {
      expect(parseAdminAnswer(answer(keep(9)), longDraft(8))?.draft.lessons).toHaveLength(9);
    });

    it("keeps new courses at 8 lessons", () => {
      expect(parseAdminAnswer(answer(keep(9)), null)).toBeNull();
    });

    it("lets an existing course grow by 4 lessons at a time", () => {
      expect(parseAdminAnswer(answer(keep(24)), longDraft(20))).not.toBeNull();
      expect(parseAdminAnswer(answer(keep(25)), longDraft(20))).toBeNull();
    });

    it("never goes past 30 lessons", () => {
      expect(maxLessonsFor(longDraft(29))).toBe(30);
      expect(parseAdminAnswer(answer(keep(31)), longDraft(30))).toBeNull();
    });
  });

  it.each([
    ["nothing", null],
    ["no lessons", answer([])],
    ["too many lessons", answer(Array.from({ length: AI_RULES.admin.maxLessons + 1 }, () => lesson()))],
    ["no reply", answer([lesson()], { reply: "" })],
    ["no course name", answer([lesson()], { name: " " })],
    ["a lesson without notes", answer([lesson({ notes: "" })])],
    ["a lesson without a gap text", answer([lesson({ gapExercise: "" })])],
    ["a gap with one option", answer([lesson({ gapExercise: "She [plays|] tennis." })])],
    ["a gap text without gaps", answer([lesson({ gapExercise: "She plays tennis." })])],
    ["no topics", answer([lesson({ topics: [] })])],
    ["too many topics", answer([lesson({ topics: [topic(), topic(), topic(), topic()] })])],
    ["a topic with one question", answer([lesson({ topics: [topic({ questions: ["only one"] })] })])],
    [
      "a topic with six questions",
      answer([lesson({ topics: [topic({ questions: ["a", "b", "c", "d", "e", "f"] })] })]),
    ],
    ["an empty question", answer([lesson({ topics: [topic({ questions: ["a", " "] })] })])],
  ])("refuses an answer with %s", (_name, raw) => {
    expect(parseAdminAnswer(raw, null)).toBeNull();
  });

  it("cuts notes that are too long to the allowed length", () => {
    const got = parseAdminAnswer(answer([lesson({ notes: "x".repeat(AI_RULES.admin.maxNotesLength + 50) })]), null);
    expect(got?.draft.lessons[0].notes).toHaveLength(AI_RULES.admin.maxNotesLength);
  });
});

describe("CourseAiService.adminDraft", () => {
  const model = (answers: unknown[]): JsonModel & { calls: number; prompts: string[] } => {
    const m = {
      calls: 0,
      prompts: [] as string[],
      generateJson: (_system: string, prompt: string) => {
        m.prompts.push(prompt);
        const a = answers[Math.min(m.calls, answers.length - 1)];
        m.calls += 1;
        return Promise.resolve(a);
      },
    };
    return m;
  };
  /** `count` is how many tries this admin has made after this one; `keys` records which counters were used. */
  const db = (count = 1, keys: string[] = []) =>
    ({
      $queryRaw: (_s: TemplateStringsArray, key: string) => {
        keys.push(key);
        return Promise.resolve([{ count }]);
      },
      authRateLimit: { deleteMany: () => Promise.resolve({ count: 0 }) },
    }) as unknown as PrismaService;
  const create = jest.fn();
  const courses = { create, update: create, assign: create } as unknown as CoursesService;

  beforeEach(() => create.mockClear());

  it("returns a draft, shows the AI the current draft without its videos, and saves nothing", async () => {
    const m = model([answer([lesson({ lessonId: "L1", topics: [topic({ topicId: "T1" })] })])]);
    const got = await new CourseAiService(courses, db(), m).adminDraft("a1", {
      prompt: "make lesson 1 easier",
      draft: previous(),
    });
    expect(got.draft.lessons[0].video?.youtubeId).toBe("abcdefghijk");
    expect(m.prompts[0]).toContain("make lesson 1 easier");
    expect(m.prompts[0]).toContain('"lessonId":"L1"');
    expect(m.prompts[0]).not.toContain("abcdefghijk");
    expect(create).not.toHaveBeenCalled();
  });

  it("asks again once when the answer breaks a rule", async () => {
    const m = model([answer([]), answer()]);
    const got = await new CourseAiService(courses, db(), m).adminDraft("a1", { prompt: "build a course" });
    expect(m.calls).toBe(2);
    expect(got.draft.name).toBe("Daily Habits");
  });

  it("says so (502) when the AI keeps breaking the rules, and does not invent a course", async () => {
    const m = model([answer([])]);
    await expect(new CourseAiService(courses, db(), m).adminDraft("a1", { prompt: "build" })).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(m.calls).toBe(2);
  });

  it("limits each admin to 20 messages per hour, before the AI is asked", async () => {
    const keys: string[] = [];
    const limit = AI_RULES.limits.adminDraftsPerWindow;
    const m = model([answer()]);
    await new CourseAiService(courses, db(limit, keys), m).adminDraft("a1", { prompt: "build" });
    expect(keys).toEqual(["ai-admin:a1"]);

    const blocked = model([answer()]);
    await expect(
      new CourseAiService(courses, db(limit + 1), blocked).adminDraft("a1", { prompt: "build" }),
    ).rejects.toMatchObject({ status: 429 });
    expect(blocked.calls).toBe(0);
  });

  it("does not count a wrong request against the limit", async () => {
    const keys: string[] = [];
    const m = model([answer()]);
    await expect(new CourseAiService(courses, db(1, keys), m).adminDraft("a1", { prompt: "" })).rejects.toThrow(
      BadRequestException,
    );
    expect(keys).toEqual([]);
    expect(m.calls).toBe(0);
  });
});
