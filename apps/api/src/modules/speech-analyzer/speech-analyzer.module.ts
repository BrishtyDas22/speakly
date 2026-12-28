import { Module } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient } from "./speech-ai.client";
import { SpeechAssessmentClient } from "./speech-assessment.client";
import { SpeechAudioService } from "./speech-audio.service";
import { SpeechScoringService } from "./speech-scoring.service";
import { SpeechSessionsController } from "./speech-sessions.controller";
import { SpeechSessionsService } from "./speech-sessions.service";
import { SpeechTopicsSeeder } from "./speech-topics.seeder";

@Module({
  controllers: [SpeechSessionsController],
  providers: [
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
