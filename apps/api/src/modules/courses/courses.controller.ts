import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { parseAssignInput, parseCourseInput } from "./course-shapes";
import { CoursesService } from "./courses.service";
import { parseTick } from "./video-progress";
import { VideoProgressService } from "./video-progress.service";

// TODO(auth): the login part is not built yet. When it is, guard `admin/*` with the admin role
// and take the learner's id from the session instead of the URL.
@Controller()
export class CoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly videoProgressService: VideoProgressService,
  ) {}

  @Get("admin/courses")
  list() {
    return this.courses.list();
  }

  // Declared before `admin/courses/:id`, so "lessons" is not read as a course id.
  @Get("admin/courses/lessons")
  lessonLibrary() {
    return this.courses.lessonLibrary();
  }

  @Get("admin/courses/:id")
  get(@Param("id") id: string) {
    return this.courses.get(id);
  }

  @Post("admin/courses")
  create(@Body() body: unknown) {
    return this.courses.create(parseCourseInput(body));
  }

  @Put("admin/courses/:id")
  update(@Param("id") id: string, @Body() body: unknown) {
    return this.courses.update(id, parseCourseInput(body));
  }

  @Delete("admin/courses/:id")
  @HttpCode(204)
  async remove(@Param("id") id: string): Promise<void> {
    await this.courses.remove(id);
  }

  @Post("admin/courses/:id/assign")
  async assign(@Param("id") id: string, @Body() body: unknown) {
    const { userIds, teamIds } = parseAssignInput(body);
    return { reached: await this.courses.assign(id, userIds, teamIds) };
  }

  @Get("users/:userId/courses")
  mine(@Param("userId") userId: string) {
    return this.courses.mine(userId);
  }

  @Get("users/:userId/courses/:courseId")
  detail(@Param("userId") userId: string, @Param("courseId") courseId: string) {
    return this.courses.detail(userId, courseId);
  }

  @Get("users/:userId/lessons/:lessonId/video-progress")
  videoProgress(@Param("userId") userId: string, @Param("lessonId") lessonId: string) {
    return this.videoProgressService.get(userId, lessonId);
  }

  @Post("users/:userId/lessons/:lessonId/video-progress")
  @HttpCode(200)
  recordVideoProgress(@Param("userId") userId: string, @Param("lessonId") lessonId: string, @Body() body: unknown) {
    return this.videoProgressService.record(userId, lessonId, parseTick(body));
  }
}
