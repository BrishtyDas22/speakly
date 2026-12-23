import { Module } from "@nestjs/common";
import { SpeechAnalyzerController } from "./speech-analyzer.controller";
import { SpeechAnalyzerService } from "./speech-analyzer.service";

@Module({
  controllers: [SpeechAnalyzerController],
  providers: [SpeechAnalyzerService],
})
export class SpeechAnalyzerModule {}
