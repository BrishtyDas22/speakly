import { Module } from "@nestjs/common";
import { AssessmentQueue } from "./assessment/assessment.queue";
import { ASSESSMENT_CLIENT } from "./assessment/assessment.types";
import { HttpAssessmentClient } from "./assessment/http-assessment.client";
import { MockAssessmentClient } from "./assessment/mock-assessment.client";
import { AudioService } from "./audio.service";
import { DevAuthGuard } from "./dev-auth.guard";
import { EngineClient } from "./engine.client";
import { PrismaService } from "./prisma.service";
import { ReportService } from "./report.service";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayController } from "./roleplay.controller";
import { RoleplayService } from "./roleplay.service";
import { WordService } from "./word.service";
import { RetryService } from "./retry.service";
import { TopicService } from "./topic.service";

@Module({
  controllers: [RoleplayController],
  providers: [
    PrismaService,
    DevAuthGuard,
    EngineClient,
    TopicService,
    AudioService,
    ReportService,
    AssessmentQueue,
    RoleplayService,
    WordService,
    RetryService,
    // THE switch for the assessment model: ASSESSMENT_MODE=mock (default, fake scores) or http (the real service).
    {
      provide: ASSESSMENT_CLIENT,
      useFactory: () =>
        roleplayConfig().assessmentMode === "http" ? new HttpAssessmentClient() : new MockAssessmentClient(),
    },
  ],
})
export class RoleplayModule {}
