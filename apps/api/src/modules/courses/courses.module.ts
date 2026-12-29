import { Module } from "@nestjs/common";
import { AdminCourseAiController } from "./ai/admin-course-ai.controller";
import { CourseAiController } from "./ai/course-ai.controller";
import { CourseAiService } from "./ai/course-ai.service";
import { JSON_MODEL } from "./ai/gemini-client";
import { buildJsonModel } from "./ai/provider-router";
import { CoursesController } from "./courses.controller";
import { CoursesService } from "./courses.service";
import { LearnerCoursesController } from "./learner-courses.controller";
import { PrismaService } from "../../prisma/prisma.service";
import { VideoProgressService } from "./video-progress.service";

@Module({
  controllers: [CoursesController, LearnerCoursesController, CourseAiController, AdminCourseAiController],
  providers: [
    CoursesService,
    VideoProgressService,
    PrismaService,
    CourseAiService,
    { provide: JSON_MODEL, useFactory: () => buildJsonModel() },
  ],
})
export class CoursesModule {}
