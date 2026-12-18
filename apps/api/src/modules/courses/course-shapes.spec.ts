import { BadRequestException } from "@nestjs/common";
import {
  type CourseDto,
  type CourseRow,
  parseAssignInput,
  parseCourseInput,
  toCourseDto,
  videoUrlFor,
  withProgress,
  youtubeIdFrom,
} from "./course-shapes";

const validBody = {
  name: "  Job Interview Essentials ",
  builtWith: "ai",
  lessons: [
    {
      id: "l1",
      title: "Introducing yourself",
      video: { youtubeId: "03S22a4K18I", title: "Simple Present" },
      topics: [{ id: "t1", title: "About you", questions: ["Tell me about yourself."] }],
    },
  ],
};

describe("parseCourseInput", () => {
  it("keeps the words of a word practice trimmed, once each, and drops an empty list", () => {
    const withWords = {
      ...validBody,
      lessons: [{ ...validBody.lessons[0], words: [" airport ", "Ticket", "ticket", "bill"] }],
    };
    expect(parseCourseInput(withWords).lessons[0].words).toEqual(["airport", "Ticket", "bill"]);
    const empty = { ...validBody, lessons: [{ ...validBody.lessons[0], words: [] }] };
    expect(parseCourseInput(empty).lessons[0].words).toBeUndefined();
  });

  it("keeps lesson notes trimmed and drops empty notes", () => {
    const withNotes = {
      ...validBody,
      lessons: [{ ...validBody.lessons[0], notes: "  Use it for habits.\n\nExample: I walk.  " }],
    };
    expect(parseCourseInput(withNotes).lessons[0].notes).toBe("Use it for habits.\n\nExample: I walk.");
    const empty = { ...validBody, lessons: [{ ...validBody.lessons[0], notes: "   " }] };
    expect(parseCourseInput(empty).lessons[0].notes).toBeUndefined();
  });

  it("keeps a fill-in-the-gaps text and drops an empty one", () => {
    const gap = "He [plays|play] football.";
    const withGap = { ...validBody, lessons: [{ ...validBody.lessons[0], gapExercise: `  ${gap}  ` }] };
    expect(parseCourseInput(withGap).lessons[0].gapExercise).toBe(gap);
    const empty = { ...validBody, lessons: [{ ...validBody.lessons[0], gapExercise: "  " }] };
    expect(parseCourseInput(empty).lessons[0].gapExercise).toBeUndefined();
  });

  it("accepts a valid course and trims text", () => {
    const input = parseCourseInput(validBody);
    expect(input.name).toBe("Job Interview Essentials");
    expect(input.description).toBe("");
    expect(input.lessons[0]).toEqual({
      id: "l1",
      title: "Introducing yourself",
      video: { youtubeId: "03S22a4K18I", title: "Simple Present" },
      topics: [{ id: "t1", title: "About you", questions: ["Tell me about yourself."] }],
    });
  });

  it.each([
    ["no name", { ...validBody, name: " " }, "Course name is required."],
    ["lessons not a list", { ...validBody, lessons: "x" }, "lessons must be a list."],
    ["bad builtWith", { ...validBody, builtWith: "manual" }, 'builtWith must be "ai" or "composed".'],
    [
      "bad video id",
      { ...validBody, lessons: [{ ...validBody.lessons[0], video: { youtubeId: "nope" } }] },
      "Lesson 1: the video needs an 11-character YouTube id.",
    ],
    [
      "empty question",
      { ...validBody, lessons: [{ ...validBody.lessons[0], topics: [{ title: "T", questions: [""] }] }] },
      "Lesson 1, topic 1 question 1 is required.",
    ],
    [
      "notes too long",
      { ...validBody, lessons: [{ ...validBody.lessons[0], notes: "x".repeat(5001) }] },
      "Lesson 1 notes must be at most 5000 characters.",
    ],
    [
      "gap text without a gap",
      { ...validBody, lessons: [{ ...validBody.lessons[0], gapExercise: "No gaps [here] at all." }] },
      "Lesson 1: the fill-in-the-gaps text needs at least one gap written like [plays|play].",
    ],
    [
      "a gap with an empty option",
      { ...validBody, lessons: [{ ...validBody.lessons[0], gapExercise: "He [plays|play] and she [one|] runs." }] },
      "Lesson 1: every gap needs at least two options and none can be empty, like [plays|play].",
    ],
    [
      "a gap whose option is only spaces",
      { ...validBody, lessons: [{ ...validBody.lessons[0], gapExercise: "He [ |play] football." }] },
      "Lesson 1: every gap needs at least two options and none can be empty, like [plays|play].",
    ],
    [
      "an empty word",
      { ...validBody, lessons: [{ ...validBody.lessons[0], words: ["airport", "  "] }] },
      "Lesson 1 word 2 is required.",
    ],
    [
      "a word that is too long",
      { ...validBody, lessons: [{ ...validBody.lessons[0], words: ["x".repeat(41)] }] },
      "Lesson 1 word 1 must be at most 40 characters.",
    ],
    [
      "too many words",
      { ...validBody, lessons: [{ ...validBody.lessons[0], words: Array.from({ length: 21 }, (_, i) => `w${i}`) }] },
      "Lesson 1 words can have at most 20 items.",
    ],
  ])("rejects %s", (_case, body, message) => {
    expect(() => parseCourseInput(body)).toThrow(new BadRequestException(message));
  });
});

describe("parseAssignInput", () => {
  it("removes duplicate ids and allows a missing list", () => {
    expect(parseAssignInput({ userIds: ["u1", "u1", "u2"] })).toEqual({ userIds: ["u1", "u2"], teamIds: [] });
  });

  it("rejects ids that are not text", () => {
    expect(() => parseAssignInput({ userIds: [1] })).toThrow(BadRequestException);
  });
});

describe("YouTube links", () => {
  it("stores the id as a URL and reads it back", () => {
    expect(youtubeIdFrom(videoUrlFor("03S22a4K18I"))).toBe("03S22a4K18I");
    expect(youtubeIdFrom("https://youtu.be/EYi-RNiaZxw")).toBe("EYi-RNiaZxw");
    expect(youtubeIdFrom("https://example.com/video")).toBeNull();
  });
});

describe("toCourseDto", () => {
  it("maps a database row to the web app's Course shape", () => {
    const row = {
      id: "c1",
      name: "Course",
      description: "",
      source: "composed",
      createdById: null,
      createdAt: new Date("2026-12-11T00:00:00Z"),
      updatedAt: new Date("2026-12-11T00:00:00Z"),
      lessons: [
        {
          id: "l1",
          courseId: "c1",
          position: 0,
          title: "With video",
          videoUrl: videoUrlFor("03S22a4K18I"),
          videoTitle: "Simple Present",
          notes: "Use it for habits.",
          gapExercise: { lessonId: "l1", text: "He [plays|play] football." },
          wordPractice: { lessonId: "l1", words: ["airport", "ticket"] },
          topics: [],
        },
        {
          id: "l2",
          courseId: "c1",
          position: 1,
          title: "No video",
          videoUrl: null,
          videoTitle: null,
          notes: null,
          topics: [],
        },
        {
          id: "l3",
          courseId: "c1",
          position: 2,
          title: "Untitled video",
          videoUrl: videoUrlFor("EYi-RNiaZxw"),
          videoTitle: null,
          topics: [],
        },
      ],
      userAssignments: [{ userId: "u1" }],
      teamAssignments: [{ teamId: "team1" }],
    } as CourseRow;

    const dto = toCourseDto(row);
    expect(dto.builtWith).toBe("composed");
    expect(dto.createdAt).toBe("2026-12-11T00:00:00.000Z");
    expect(dto.lessons[0].video).toEqual({ youtubeId: "03S22a4K18I", title: "Simple Present" });
    expect(dto.lessons[1]).not.toHaveProperty("video");
    expect(dto.lessons[0].notes).toBe("Use it for habits.");
    expect(dto.lessons[1]).not.toHaveProperty("notes");
    expect(dto.lessons[0].gapExercise).toBe("He [plays|play] football.");
    expect(dto.lessons[1]).not.toHaveProperty("gapExercise");
    expect(dto.lessons[0].words).toEqual(["airport", "ticket"]);
    expect(dto.lessons[1]).not.toHaveProperty("words");
    expect(dto.lessons[2].video).toEqual({ youtubeId: "EYi-RNiaZxw", title: "Untitled video" });
    expect(dto.assignedUserIds).toEqual(["u1"]);
    expect(dto.assignedTeamIds).toEqual(["team1"]);
  });
});

describe("withProgress", () => {
  const course: CourseDto = {
    id: "c1",
    name: "Course",
    description: "",
    createdAt: "2026-12-11T00:00:00.000Z",
    builtWith: "ai",
    lessons: [
      {
        id: "l1",
        title: "L1",
        topics: [
          { id: "t1", title: "T1", questions: [] },
          { id: "t2", title: "T2", questions: [] },
        ],
      },
    ],
    assignedUserIds: [],
    assignedTeamIds: [],
  };

  it("counts done topics, keeps the newest report and ignores deleted topics", () => {
    const p = withProgress(course, [
      { id: "r1", lessonTopicId: "t1", level: "A2" },
      { id: "r2", lessonTopicId: "t1", level: "B1" },
      { id: "r3", lessonTopicId: "gone", level: "C1" },
      { id: "r4", lessonTopicId: null, level: null },
    ]);
    expect(p.total).toBe(2);
    expect(p.done).toBe(1);
    expect(p.topicStatus).toEqual({ t1: { reportId: "r2", level: "B1" } });
  });
});
