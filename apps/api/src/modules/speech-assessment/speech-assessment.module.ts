import { BadRequestException, Body, Controller, Module, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { RequireRole } from "../auth/require-role";
import { SpeechAssessmentService } from "./speech-assessment.service";

const MAX_BYTES = 5 * 1024 * 1024; // two minutes of 16 kHz mono WAV is under 4 MB

@RequireRole("user")
@Controller("speech-assessment")
export class SpeechAssessmentController {
  constructor(private readonly service: SpeechAssessmentService) {}

  @Post()
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_BYTES, files: 1 } }))
  assess(@UploadedFile() file: { buffer: Buffer } | undefined, @Body() body: Record<string, string>) {
    let questions: unknown;
    try {
      questions = JSON.parse(body.questions ?? "[]");
    } catch {
      questions = null;
    }
    if (!file || !Array.isArray(questions) || !questions.every((q) => typeof q === "string")) {
      throw new BadRequestException("Send the recording, the topic and the questions.");
    }
    return this.service.assess(file.buffer, String(body.topic ?? "").slice(0, 200), questions);
  }
}

@Module({ controllers: [SpeechAssessmentController], providers: [SpeechAssessmentService] })
export class SpeechAssessmentModule {}
