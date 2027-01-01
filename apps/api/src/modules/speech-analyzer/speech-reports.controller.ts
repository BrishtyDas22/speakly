import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { CurrentUser, RequireRole } from "../auth/require-role";
import type { SessionUser } from "../auth/auth.service";
import type { UploadedAudio } from "./speech-analyzer.service";
import { SpeechReportsService } from "./speech-reports.service";

const limits = {
  fileSize: Number(process.env.SPEECH_AUDIO_MAX_BYTES ?? 25 * 1024 * 1024),
  files: 1,
  fieldSize: 4 * 1024 * 1024, // the report JSON with every word and its time
};

@Controller("speech/reports")
@RequireRole("user")
export class SpeechReportsController {
  constructor(private readonly reports: SpeechReportsService) {}

  /** Form fields: `report` (JSON) and `audio` (the recording, optional). */
  @Post()
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits }))
  create(@CurrentUser() user: SessionUser, @Body("report") report: unknown, @UploadedFile() audio?: UploadedAudio) {
    return this.reports.create(user.id, report, audio);
  }

  @Get()
  list(@CurrentUser() user: SessionUser) {
    return this.reports.list(user.id);
  }

  @Get("other-feedback")
  otherFeedback(@CurrentUser() user: SessionUser) {
    return this.reports.otherFeedback(user.id);
  }

  @Patch(":id/coaching")
  saveCoaching(@CurrentUser() user: SessionUser, @Param("id") id: string, @Body("coaching") coaching: unknown) {
    return this.reports.saveCoaching(user.id, id, coaching);
  }

  /** `sendFile` answers byte ranges, which the player needs to jump around in the recording. */
  @Get(":id/audio")
  async audio(@CurrentUser() user: SessionUser, @Param("id") id: string, @Res() res: Response) {
    res.sendFile(await this.reports.audioPath(user.id, id));
  }
}
