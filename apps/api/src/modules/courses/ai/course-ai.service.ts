import { BadGatewayException, HttpException, HttpStatus, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { allowAttempt } from "../../auth/rate-limit";
import { PrismaService } from "../../../prisma/prisma.service";
import type { CourseDto, LessonDto } from "../course-shapes";
import { CoursesService } from "../courses.service";
import { ADMIN_SCHEMA, draftForPrompt, parseAdminAnswer, parseAdminRequest, type AdminReply } from "./admin-draft";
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

    await this.allow(`ai-course:${userId}`, AI_RULES.limits.coursesPerWindow, "AI courses");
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

    await this.allow(`ai-course:${userId}`, AI_RULES.limits.coursesPerWindow, "AI courses");
    let plan: LibraryPlan | null = null;
    const ids = lessons.map((l) => l.id);
    for (let i = 0; i < TRIES && !plan; i++) {
      plan = parseLibraryPlan(await this.model.generateJson(systemInstruction("library"), prompt, LIBRARY_SCHEMA), ids);
    }
    return this.save(userId, libraryCourseInput(plan ?? fallbackLibraryPlan(kind, topic, lessons), lessons));
  }

  /**
   * An admin chats with the AI to draft a course or change the draft on their screen. Nothing is saved here:
   * the admin reviews the draft and saves it with the normal Save button. Videos are never touched by the AI.
   */
  async adminDraft(adminId: string, body: unknown): Promise<AdminReply> {
    const { prompt, draft } = parseAdminRequest(body);
    await this.allow(`ai-admin:${adminId}`, AI_RULES.limits.adminDraftsPerWindow, "AI messages");
    const message = draft
      ? `Current draft (JSON):\n${draftForPrompt(draft)}\n\nAdmin says: ${prompt}`
      : `Admin says: ${prompt}`;

    for (let i = 0; i < TRIES; i++) {
      const answer = parseAdminAnswer(
        await this.model.generateJson(systemInstruction("admin"), message, ADMIN_SCHEMA),
        draft,
      );
      if (answer) return answer;
    }
    throw new BadGatewayException(
      "The AI could not make a usable draft this time. Please try again or say it differently.",
    );
  }

  /** One try can cost up to 4 Gemini requests, so one person gets a few per hour. Checked after the request itself is valid. */
  private async allow(key: string, limit: number, what: string): Promise<void> {
    if (!(await allowAttempt(this.db, [[key, limit]], AI_RULES.limits.windowMinutes))) {
      throw new HttpException(
        `You can ask for ${limit} ${what} per hour. Please try again a little later.`,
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
