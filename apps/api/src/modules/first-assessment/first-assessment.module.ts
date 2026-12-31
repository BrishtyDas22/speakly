import { Module } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { FirstAssessmentController } from "./first-assessment.controller";
import { FirstAssessmentService } from "./first-assessment.service";
import { AssessmentSpeechClient } from "./speech.client";

@Module({
  controllers: [FirstAssessmentController],
  providers: [FirstAssessmentService, AssessmentSpeechClient, PrismaService],
})
export class FirstAssessmentModule {}
