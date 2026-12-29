import { Module } from "@nestjs/common";
import { SpeechAnalyzerController } from "./speech-analyzer.controller";
import { SpeechAnalyzerService } from "./speech-analyzer.service";
import { SpeechReportsController } from "./speech-reports.controller";
import { SpeechReportsService } from "./speech-reports.service";

@Module({
  controllers: [SpeechAnalyzerController, SpeechReportsController],
  providers: [SpeechAnalyzerService, SpeechReportsService],
})
export class SpeechAnalyzerModule {}
