import { Module } from "@nestjs/common";
import { CoursesController } from "./courses.controller";
import { CoursesService } from "./courses.service";
import { LearnerCoursesController } from "./learner-courses.controller";
import { PrismaService } from "../../prisma/prisma.service";
import { VideoProgressService } from "./video-progress.service";

@Module({
  controllers: [CoursesController, LearnerCoursesController],
  providers: [CoursesService, VideoProgressService, PrismaService],
})
export class CoursesModule {}
