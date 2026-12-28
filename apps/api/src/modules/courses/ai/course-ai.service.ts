import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { allowAttempt } from "../../auth/rate-limit";
import { PrismaService } from "../../../prisma/prisma.service";
import type { CourseDto, LessonDto } from "../course-shapes";
import { CoursesService } from "../courses.service";
import { AI_RULES, systemInstruction } from "./ai-rules";
import {
  LIBRARY_SCHEMA,
  WORDS_SCHEMA,
  cleanWords,
  fallbackLibraryPlan,
  fallbackWordsPlan,
  libraryCourseInput,
  parseLibraryPlan,
  parseLibraryRequest,
  parseWordsPlan,
  wordsCourseInput,
  type LibraryPlan,
  type WordsPlan,
} from "./course-ai";
import { JSON_MODEL, type JsonModel } from "./gemini-client";

const TRIES = 2;

/** A learner asks the AI for a course. The AI proposes; the code in course-ai.ts checks against AI_RULES. */
@Injectable()
export class CourseAiService {
  constructor(
    private readonly courses: CoursesService,
    private readonly db: PrismaService,
    @Inject(JSON_MODEL) private readonly model: JsonModel,
  ) {}

  /** Exactly the learner's 10 words: no more, no fewer. */
  async fromWords(userId: string, body: unknown): Promise<CourseDto> {
    const words = cleanWords((body as { words?: unknown } | null)?.words);
    const prompt = `The learner's ${words.length} words (use each exactly once):\n${words.map((w) => `- ${w}`).join("\n")}`;

    await this.allow(userId);
    let plan: WordsPlan | null = null;
    for (let i = 0; i < TRIES && !plan; i++) {
      plan = parseWordsPlan(await this.model.generateJson(systemInstruction("words"), prompt, WORDS_SCHEMA), words);
    }
    return this.save(userId, wordsCourseInput(plan ?? fallbackWordsPlan(words)));
  }

  /** A course of existing video lessons about articles or tenses. */
  async fromLibrary(userId: string, body: unknown): Promise<CourseDto> {
    const { kind, topic } = parseLibraryRequest(body);
    const sources: string[] = [...AI_RULES.library.kinds[kind].courseIds];
    const lessons: LessonDto[] = (await this.courses.lessonLibrary())
      .filter((item) => sources.includes(item.courseId))
      .map((item) => item.lesson);
    if (lessons.length === 0) throw new NotFoundException(`There are no ${kind} lessons in the library yet.`);

    const list = lessons.map((l) => `${l.id}: ${l.title} - ${(l.notes ?? "").slice(0, 100).replace(/\s+/g, " ")}`);
    const prompt = `Learner wants a course about ${AI_RULES.library.kinds[kind].label}${topic ? `, about: "${topic}"` : ""}.\nLessons you may choose from:\n${list.join("\n")}`;

    await this.allow(userId);
    let plan: LibraryPlan | null = null;
    const ids = lessons.map((l) => l.id);
    for (let i = 0; i < TRIES && !plan; i++) {
      plan = parseLibraryPlan(await this.model.generateJson(systemInstruction("library"), prompt, LIBRARY_SCHEMA), ids);
    }
    return this.save(userId, libraryCourseInput(plan ?? fallbackLibraryPlan(kind, topic, lessons), lessons));
  }

  /** One try can cost up to 4 Gemini requests, so a learner gets a few per hour. Checked after the request itself is valid. */
  private async allow(userId: string): Promise<void> {
    const { coursesPerWindow, windowMinutes } = AI_RULES.limits;
    if (!(await allowAttempt(this.db, [[`ai-course:${userId}`, coursesPerWindow]], windowMinutes))) {
      throw new HttpException(
        `You can create ${coursesPerWindow} AI courses per hour. Please try again a little later.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async save(userId: string, input: Parameters<CoursesService["create"]>[0]): Promise<CourseDto> {
    const course = await this.courses.create(input, userId);
    await this.courses.assign(course.id, [userId], []);
    return { ...course, assignedUserIds: [userId] };
  }
}
