import { Body, Controller, HttpCode, Param, Post } from "@nestjs/common";
import type { SessionUser } from "../../auth/auth.service";
import { CurrentUser, RequireRole } from "../../auth/require-role";
import { ownData } from "../learner-courses.controller";
import { CourseAiService } from "./course-ai.service";

// Learners only, and only for themselves. The new course is assigned to the learner who asked.
@RequireRole("user")
@Controller()
export class CourseAiController {
  constructor(private readonly ai: CourseAiService) {}

  /** Body: { words: string[] } with exactly 10 different words. */
  @Post("users/:userId/courses/ai/words")
  @HttpCode(201)
  fromWords(@Param("userId") userId: string, @Body() body: unknown, @CurrentUser() user: SessionUser) {
    ownData(userId, user);
    return this.ai.fromWords(userId, body);
  }

  /** Body: { kind: "article" | "tense", topic?: string }. */
  @Post("users/:userId/courses/ai/library")
  @HttpCode(201)
  fromLibrary(@Param("userId") userId: string, @Body() body: unknown, @CurrentUser() user: SessionUser) {
    ownData(userId, user);
    return this.ai.fromLibrary(userId, body);
  }
}
