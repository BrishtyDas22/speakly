import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser, RequireRole } from "../auth/require-role";
import { SpeechAssessmentService } from "./speech-assessment.service";
import { SpeechServiceClient } from "./speech-service.client";

const MAX_BYTES = 12 * 1024 * 1024; // six minutes of 16 kHz mono WAV

@RequireRole("user")
@Controller("speech-assessment")
export class SpeechAssessmentController {
  constructor(private readonly service: SpeechAssessmentService) {}

  @Post()
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_BYTES, files: 1 } }))
  start(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body() body: Record<string, string>,
  ) {
    let questions: unknown;
    try {
      questions = JSON.parse(body.questions ?? "[]");
    } catch {
      questions = null;
    }
    if (!file || !Array.isArray(questions) || !questions.every((q) => typeof q === "string")) {
      throw new BadRequestException("Send the recording, the topic and the questions.");
    }
    return this.service.start(user.id, file.buffer, String(body.topic ?? "").slice(0, 200), questions);
  }

  @Get(":id")
  find(@CurrentUser() user: { id: string }, @Param("id") id: string) {
    const job = this.service.find(user.id, id);
    if (job.status === "READY") return { status: job.status, report: job.report };
    return job.status === "FAILED" ? { status: job.status, message: job.message } : { status: job.status };
  }
}

@Module({ controllers: [SpeechAssessmentController], providers: [SpeechAssessmentService, SpeechServiceClient] })
export class SpeechAssessmentModule {}
