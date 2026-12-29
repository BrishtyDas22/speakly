import type { PrismaService } from "../../prisma/prisma.service";
import type { CourseInput } from "./course-shapes";
import { CoursesService, SAVE_TRANSACTION } from "./courses.service";

const status = (code: number) => has({ status: code }) as unknown as Error;
const has = (o: object) => expect.objectContaining(o) as unknown as object;

/** The course as it is in the database: lesson L1 (topics T1, T2) and lesson L2 (topic T3). */
const oldLessons = [
  { id: "L1", topics: [{ id: "T1" }, { id: "T2" }] },
  { id: "L2", topics: [{ id: "T3" }] },
];

function setup() {
  const tx = {
    course: { findUnique: jest.fn().mockResolvedValue({ id: "c1" }), update: jest.fn().mockResolvedValue({}) },
    lesson: {
      findMany: jest.fn().mockResolvedValue(oldLessons),
      deleteMany: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => Promise.resolve({ id: where.id })),
      create: jest.fn().mockResolvedValue({ id: "L-new" }),
    },
    lessonWordPractice: { upsert: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    lessonGapExercise: { upsert: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
    lessonTopic: {
      deleteMany: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const transaction = jest.fn((run: (t: typeof tx) => Promise<unknown>) => run(tx));
  const service = new CoursesService({ $transaction: transaction } as unknown as PrismaService);
  jest.spyOn(service, "get").mockResolvedValue({} as never);
  return { service, tx, transaction };
}

const input = (lessons: CourseInput["lessons"]): CourseInput => ({
  name: "Course",
  description: "",
  builtWith: "composed",
  lessons,
});

describe("CoursesService.update (saving lessons)", () => {
  it("keeps the ids that stay, creates new ones, deletes the rest and renumbers positions", async () => {
    const { service, tx } = setup();
    await service.update(
      "c1",
      input([
        {
          id: "L2",
          title: "Moved up",
          topics: [
            { id: "T3", title: "Kept", questions: ["q"] },
            { title: "New", questions: [] },
          ],
        },
        { title: "Brand new lesson", topics: [] },
      ]),
    );

    // T1, T2 and lesson L1 are left out, so they are deleted
    expect(tx.lessonTopic.deleteMany).toHaveBeenCalledWith({
      where: { lesson: { courseId: "c1" }, id: { notIn: ["T3"] } },
    });
    expect(tx.lesson.deleteMany).toHaveBeenCalledWith({ where: { courseId: "c1", id: { notIn: ["L2"] } } });
    // L2 is updated in place (its id, and so its reports, stay) and now comes first
    expect(tx.lesson.update).toHaveBeenCalledWith(has({ where: { id: "L2" }, data: has({ position: 0 }) }));
    expect(tx.lesson.create).toHaveBeenCalledWith({ data: has({ position: 1, courseId: "c1" }) });
    // T3 is kept at position 0, the new topic is created at position 1
    expect(tx.lessonTopic.update).toHaveBeenCalledWith({
      where: { id: "T3" },
      data: has({ position: 0 }),
    });
    expect(tx.lessonTopic.create).toHaveBeenCalledWith({
      data: has({ lessonId: "L2", position: 1 }),
    });
  });

  it("does not take over a topic or lesson id that belongs to another course", async () => {
    const { service, tx } = setup();
    await service.update(
      "c1",
      input([{ id: "OTHER-LESSON", title: "A", topics: [{ id: "OTHER-TOPIC", title: "B", questions: [] }] }]),
    );
    expect(tx.lesson.update).not.toHaveBeenCalled();
    expect(tx.lessonTopic.update).not.toHaveBeenCalled();
    expect(tx.lesson.create).toHaveBeenCalledTimes(1);
    expect(tx.lessonTopic.create).toHaveBeenCalledTimes(1);
  });

  it("saves a fill-in-the-gaps exercise and removes it when the lesson has none", async () => {
    const { service, tx } = setup();
    await service.update(
      "c1",
      input([
        { id: "L2", title: "With gaps", gapExercise: "He [plays|play] football.", topics: [] },
        { id: "L1", title: "Without", topics: [] },
      ]),
    );
    expect(tx.lessonGapExercise.upsert).toHaveBeenCalledTimes(1);
    expect(tx.lessonGapExercise.upsert).toHaveBeenCalledWith({
      where: { lessonId: "L2" },
      create: { lessonId: "L2", text: "He [plays|play] football." },
      update: { text: "He [plays|play] football." },
    });
    expect(tx.lessonGapExercise.deleteMany).toHaveBeenCalledWith({ where: { lessonId: "L1" } });
  });

  it("saves the words of a word practice and removes them when the lesson has none", async () => {
    const { service, tx } = setup();
    await service.update(
      "c1",
      input([
        { id: "L2", title: "With words", words: ["airport", "ticket"], topics: [] },
        { id: "L1", title: "Without", topics: [] },
      ]),
    );
    expect(tx.lessonWordPractice.upsert).toHaveBeenCalledTimes(1);
    expect(tx.lessonWordPractice.upsert).toHaveBeenCalledWith({
      where: { lessonId: "L2" },
      create: { lessonId: "L2", words: ["airport", "ticket"] },
      update: { words: ["airport", "ticket"] },
    });
    expect(tx.lessonWordPractice.deleteMany).toHaveBeenCalledWith({ where: { lessonId: "L1" } });
  });

  it("refuses the same lesson or topic twice", async () => {
    await expect(
      setup().service.update(
        "c1",
        input([
          { id: "L1", title: "A", topics: [] },
          { id: "L1", title: "B", topics: [] },
        ]),
      ),
    ).rejects.toThrow(status(400));
    await expect(
      setup().service.update(
        "c1",
        input([
          {
            id: "L1",
            title: "A",
            topics: [
              { id: "T1", title: "x", questions: [] },
              { id: "T1", title: "y", questions: [] },
            ],
          },
        ]),
      ),
    ).rejects.toThrow(status(400));
  });

  it("allows a long save: the transaction gets a longer timeout than Prisma's default", async () => {
    const { service, transaction } = setup();
    await service.update("c1", input([]));
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), SAVE_TRANSACTION);
    expect(SAVE_TRANSACTION.timeout).toBeGreaterThan(5_000);
  });
});

describe("courses made by a learner (AI builder)", () => {
  const learnerMade = { OR: [{ createdById: null }, { createdBy: { is: { role: { not: "user" } } } }] };

  it("keeps them out of the admin list and out of the lesson library", async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new CoursesService({
      course: { findMany },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService);
    await service.list();
    await service.lessonLibrary();
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [args] of findMany.mock.calls as [{ where: unknown }][]) expect(args.where).toEqual(learnerMade);
  });

  it("saves the learner as the creator, and no creator for admin courses", async () => {
    const { service, tx } = setup();
    const create = jest.fn().mockResolvedValue({ id: "c9" });
    (tx as unknown as { course: Record<string, unknown> }).course.create = create;
    await service.create(input([]), "u1");
    await service.create(input([]));
    expect(create).toHaveBeenNthCalledWith(1, { data: has({ createdById: "u1" }) });
    expect(create).toHaveBeenNthCalledWith(2, { data: has({ createdById: undefined }) });
  });
});
