import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiError } from "../auth/auth.errors";
import type { SessionUser } from "../auth/auth.service";
import { CurrentUser, RequireRole } from "../auth/require-role";
import { CoursesService } from "./courses.service";
import { parseTick } from "./video-progress";
import { VideoProgressService } from "./video-progress.service";

/** A learner may only read and write their own data: the id in the URL must be the signed-in user. */
export function ownData(userId: string, user: SessionUser): void {
  if (userId !== user.id) throw new ApiError("forbidden");
}

// Learners only (401 without a session, 403 for the admin). A learner only reaches courses that are
// assigned to them, directly or through their team, and only their own progress.
@RequireRole("user")
@Controller()
export class LearnerCoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly videoProgressService: VideoProgressService,
  ) {}

  @Get("users/:userId/courses")
  mine(@Param("userId") userId: string, @CurrentUser() user: SessionUser) {
    ownData(userId, user);
    return this.courses.mine(userId);
  }

  @Get("users/:userId/courses/:courseId")
  detail(@Param("userId") userId: string, @Param("courseId") courseId: string, @CurrentUser() user: SessionUser) {
    ownData(userId, user);
    return this.courses.detail(userId, courseId);
  }

  @Get("users/:userId/lessons/:lessonId/video-progress")
  videoProgress(
    @Param("userId") userId: string,
    @Param("lessonId") lessonId: string,
    @CurrentUser() user: SessionUser,
  ) {
    ownData(userId, user);
    return this.videoProgressService.get(userId, lessonId);
  }

  @Post("users/:userId/lessons/:lessonId/video-progress")
  @HttpCode(200)
  recordVideoProgress(
    @Param("userId") userId: string,
    @Param("lessonId") lessonId: string,
    @Body() body: unknown,
    @CurrentUser() user: SessionUser,
  ) {
    ownData(userId, user);
    return this.videoProgressService.record(userId, lessonId, parseTick(body));
  }
}
