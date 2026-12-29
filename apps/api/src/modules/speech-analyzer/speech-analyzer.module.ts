import { Module } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient } from "./speech-ai.client";
import { SpeechAnalyzerController } from "./speech-analyzer.controller";
import { SpeechAnalyzerService } from "./speech-analyzer.service";
import { SpeechAssessmentClient } from "./speech-assessment.client";
import { SpeechAudioService } from "./speech-audio.service";
import { SpeechReportsController } from "./speech-reports.controller";
import { SpeechReportsService } from "./speech-reports.service";
import { SpeechScoringService } from "./speech-scoring.service";
import { SpeechSessionsController } from "./speech-sessions.controller";
import { SpeechSessionsService } from "./speech-sessions.service";
import { SpeechTopicsSeeder } from "./speech-topics.seeder";

@Module({
  controllers: [SpeechAnalyzerController, SpeechReportsController, SpeechSessionsController],
  providers: [
    SpeechAnalyzerService,
    SpeechReportsService,
    SpeechSessionsService,
    SpeechTopicsSeeder,
    SpeechAudioService,
    SpeechAiClient,
    SpeechScoringService,
    SpeechAssessmentClient,
    PrismaService,
  ],
})
export class SpeechAnalyzerModule {}
