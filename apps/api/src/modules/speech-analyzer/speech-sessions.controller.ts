import { Body, Controller, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { UploadedAudio } from "./speech-audio.service";
import { parseCreateInput } from "./speech-shapes";
import { SpeechSessionsService } from "./speech-sessions.service";
import { speechConfig } from "./speech.config";

// TODO(auth): the login part is not built yet. When it is, take the learner's id from the session
// instead of the URL (the same as the courses part).
@Controller("users/:userId/speech/sessions")
export class SpeechSessionsController {
  constructor(private readonly sessions: SpeechSessionsService) {}

  /** Form fields: `audio` (the recording), `speechTopicId`, `durationSec`. Answers at once with a queued session. */
  @Post()
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: speechConfig().maxBytes, files: 1 } }))
  create(@Param("userId") userId: string, @Body() body: unknown, @UploadedFile() audio: UploadedAudio | undefined) {
    return this.sessions.create(userId, parseCreateInput(body), audio);
  }

  /** The web app asks this every second or two while the Analyzing page is open. */
  @Get(":id")
  get(@Param("userId") userId: string, @Param("id") id: string) {
    return this.sessions.get(userId, id);
  }

  @Post(":id/retry")
  @HttpCode(202)
  retry(@Param("userId") userId: string, @Param("id") id: string) {
    return this.sessions.retry(userId, id);
  }
}
