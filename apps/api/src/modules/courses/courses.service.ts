import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import {
  courseInclude,
  type CourseDto,
  type CourseInput,
  type CourseProgressDto,
  type LessonDto,
  toCourseDto,
  videoUrlFor,
  withProgress,
} from "./course-shapes";
import { PrismaService } from "../../prisma/prisma.service";

/** Added to every old position before re-numbering, so the unique (parent, position) keys never clash. */
const MOVE_ASIDE = 100_000;

/** Saving a course runs one query per lesson and topic, so allow more than Prisma's 5 s default. */
export const SAVE_TRANSACTION = { maxWait: 10_000, timeout: 30_000 };

/**
 * Courses a learner made with "Create my course" belong to that learner only. They stay out of the
 * admin course list and out of the lesson library (so library lessons are not copied again and again).
 */
const NOT_LEARNER_MADE: Prisma.CourseWhereInput = {
  OR: [{ createdById: null }, { createdBy: { is: { role: { not: "user" } } } }],
};

@Injectable()
export class CoursesService {
  constructor(private readonly db: PrismaService) {}

  // ───────────── admin ─────────────

  /** All courses, with how many learners each one reaches (directly or through a team). */
  async list(): Promise<{ course: CourseDto; assignees: number }[]> {
    const rows = await this.db.course.findMany({
      where: NOT_LEARNER_MADE,
      include: courseInclude,
      orderBy: { createdAt: "desc" },
    });
    const teamIds = [...new Set(rows.flatMap((r) => r.teamAssignments.map((a) => a.teamId)))];
    const members = await this.db.user.findMany({
      where: { teamId: { in: teamIds } },
      select: { id: true, teamId: true },
    });
    return rows.map((row) => {
      const course = toCourseDto(row);
      const reached = new Set(course.assignedUserIds);
      for (const m of members) if (m.teamId && course.assignedTeamIds.includes(m.teamId)) reached.add(m.id);
      return { course, assignees: reached.size };
    });
  }

  async get(courseId: string): Promise<CourseDto> {
    const row = await this.db.course.findUnique({ where: { id: courseId }, include: courseInclude });
    if (!row) throw new NotFoundException("Course not found.");
    return toCourseDto(row);
  }

  /** Every lesson of every course, for "compose a course from existing lessons". */
  async lessonLibrary(): Promise<{ courseId: string; courseName: string; lesson: LessonDto }[]> {
    const rows = await this.db.course.findMany({
      where: NOT_LEARNER_MADE,
      include: courseInclude,
      orderBy: { createdAt: "desc" },
    });
    return rows.flatMap((row) => {
      const c = toCourseDto(row);
      return c.lessons.map((lesson) => ({ courseId: c.id, courseName: c.name, lesson }));
    });
  }

  /** `createdById` is set only when a learner makes the course (the AI builder); admin courses have none. */
  async create(input: CourseInput, createdById?: string): Promise<CourseDto> {
    const id = await this.db.$transaction(async (tx) => {
      const course = await tx.course.create({
        data: { name: input.name, description: input.description, source: input.builtWith, createdById },
      });
      await this.saveLessons(tx, course.id, input);
      return course.id;
    }, SAVE_TRANSACTION);
    return this.get(id);
  }

  async update(courseId: string, input: CourseInput): Promise<CourseDto> {
    await this.db.$transaction(async (tx) => {
      const found = await tx.course.findUnique({ where: { id: courseId }, select: { id: true } });
      if (!found) throw new NotFoundException("Course not found.");
      await tx.course.update({ where: { id: courseId }, data: { name: input.name, description: input.description } });
      await this.saveLessons(tx, courseId, input);
    }, SAVE_TRANSACTION);
    return this.get(courseId);
  }

  async remove(courseId: string): Promise<void> {
    const { count } = await this.db.course.deleteMany({ where: { id: courseId } });
    if (count === 0) throw new NotFoundException("Course not found.");
  }

  /** Adds users and teams to a course (keeps the ones already there). Returns how many learners it reached. */
  async assign(courseId: string, userIds: string[], teamIds: string[]): Promise<number> {
    await this.get(courseId);
    const [users, teams] = await Promise.all([
      this.db.user.findMany({ where: { id: { in: userIds } }, select: { id: true } }),
      this.db.team.findMany({ where: { id: { in: teamIds } }, select: { id: true } }),
    ]);
    if (users.length !== userIds.length) throw new BadRequestException("Some users do not exist.");
    if (teams.length !== teamIds.length) throw new BadRequestException("Some teams do not exist.");

    await this.db.$transaction([
      this.db.courseUserAssignment.createMany({
        data: userIds.map((userId) => ({ courseId, userId })),
        skipDuplicates: true,
      }),
      this.db.courseTeamAssignment.createMany({
        data: teamIds.map((teamId) => ({ courseId, teamId })),
        skipDuplicates: true,
      }),
    ]);

    const members = await this.db.user.findMany({ where: { teamId: { in: teamIds } }, select: { id: true } });
    return new Set([...userIds, ...members.map((m) => m.id)]).size;
  }

  // ───────────── learner ─────────────

  /** Courses given to the user directly or through their team, with progress. */
  async mine(userId: string): Promise<CourseProgressDto[]> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { teamId: true } });
    if (!user) throw new NotFoundException("User not found.");
    const rows = await this.db.course.findMany({
      where: {
        OR: [
          { userAssignments: { some: { userId } } },
          ...(user.teamId ? [{ teamAssignments: { some: { teamId: user.teamId } } }] : []),
        ],
      },
      include: courseInclude,
      orderBy: { createdAt: "desc" },
    });
    const reports = await this.db.report.findMany({
      where: { userId, type: "course", courseId: { in: rows.map((r) => r.id) } },
      select: { id: true, courseId: true, lessonTopicId: true, level: true },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) =>
      withProgress(
        toCourseDto(row),
        reports.filter((r) => r.courseId === row.id),
      ),
    );
  }

  async detail(userId: string, courseId: string): Promise<CourseProgressDto> {
    const course = (await this.mine(userId)).find((c) => c.id === courseId);
    if (!course) throw new NotFoundException("This course isn't assigned to you.");
    return course;
  }

  // ───────────── saving lessons ─────────────

  /**
   * Makes the course's lessons and topics match `input`.
   * Lessons and topics that keep their id are updated (so learners' reports stay linked),
   * new ones are created, and ones left out are deleted.
   */
  private async saveLessons(tx: Prisma.TransactionClient, courseId: string, input: CourseInput): Promise<void> {
    const old = await tx.lesson.findMany({ where: { courseId }, include: { topics: { select: { id: true } } } });
    const oldLessonIds = new Set(old.map((l) => l.id));
    const keepLesson = (id?: string): id is string => !!id && oldLessonIds.has(id);
    const keptLessons = new Set(input.lessons.map((l) => l.id).filter(keepLesson));

    // A topic can only be kept if its old lesson is kept: deleting a lesson deletes its topics.
    const oldTopicIds = new Set(old.filter((l) => keptLessons.has(l.id)).flatMap((l) => l.topics.map((t) => t.id)));
    const keepTopic = (id?: string): id is string => !!id && oldTopicIds.has(id);
    const keptTopics = new Set(input.lessons.flatMap((l) => l.topics.map((t) => t.id)).filter(keepTopic));
    if (keptLessons.size !== input.lessons.filter((l) => keepLesson(l.id)).length) {
      throw new BadRequestException("A lesson appears twice.");
    }
    if (keptTopics.size !== input.lessons.flatMap((l) => l.topics).filter((t) => keepTopic(t.id)).length) {
      throw new BadRequestException("A topic appears twice.");
    }

    await tx.lessonTopic.deleteMany({ where: { lesson: { courseId }, id: { notIn: [...keptTopics] } } });
    await tx.lesson.deleteMany({ where: { courseId, id: { notIn: [...keptLessons] } } });
    await tx.lesson.updateMany({ where: { courseId }, data: { position: { increment: MOVE_ASIDE } } });
    await tx.lessonTopic.updateMany({ where: { lesson: { courseId } }, data: { position: { increment: MOVE_ASIDE } } });

    for (const [position, l] of input.lessons.entries()) {
      const data = {
        position,
        title: l.title,
        videoUrl: l.video ? videoUrlFor(l.video.youtubeId) : null,
        videoTitle: l.video?.title || null,
        notes: l.notes || null,
      };
      const lessonId = keepLesson(l.id)
        ? (await tx.lesson.update({ where: { id: l.id }, data })).id
        : (await tx.lesson.create({ data: { ...data, courseId } })).id;

      if (l.gapExercise) {
        await tx.lessonGapExercise.upsert({
          where: { lessonId },
          create: { lessonId, text: l.gapExercise },
          update: { text: l.gapExercise },
        });
      } else {
        await tx.lessonGapExercise.deleteMany({ where: { lessonId } });
      }

      if (l.words?.length) {
        await tx.lessonWordPractice.upsert({
          where: { lessonId },
          create: { lessonId, words: l.words },
          update: { words: l.words },
        });
      } else {
        await tx.lessonWordPractice.deleteMany({ where: { lessonId } });
      }

      for (const [tPos, t] of l.topics.entries()) {
        const topic = { lessonId, position: tPos, title: t.title, questions: t.questions };
        if (keepTopic(t.id)) await tx.lessonTopic.update({ where: { id: t.id }, data: topic });
        else await tx.lessonTopic.create({ data: topic });
      }
    }
  }
}
