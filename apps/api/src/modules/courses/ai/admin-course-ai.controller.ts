import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import type { SessionUser } from "../../auth/auth.service";
import { CurrentUser, RequireRole } from "../../auth/require-role";
import { CourseAiService } from "./course-ai.service";

// Admins only (401 without a session, 403 for a learner). The AI drafts; the admin saves.
@RequireRole("admin")
@Controller()
export class AdminCourseAiController {
  constructor(private readonly ai: CourseAiService) {}

  /** Body: { prompt: string, draft?: the course on the admin's screen }. Answers { reply, draft }. Saves nothing. */
  @Post("admin/courses/ai/draft")
  @HttpCode(200)
  draft(@Body() body: unknown, @CurrentUser() admin: SessionUser) {
    return this.ai.adminDraft(admin.id, body);
  }
}
