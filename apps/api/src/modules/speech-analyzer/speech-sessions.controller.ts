import { Body, Controller, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { SessionUser } from "../auth/auth.service";
import { CurrentUser, RequireRole } from "../auth/require-role";
import type { UploadedAudio } from "./speech-audio.service";
import { parseCreateInput } from "./speech-shapes";
import { SpeechSessionsService } from "./speech-sessions.service";
import { speechConfig } from "./speech.config";

/**
 * Learners only. The learner is the one who is logged in (the session cookie), never an id from the URL,
 * so nobody can open or start another learner's session.
 */
@RequireRole("user")
@Controller("speech/sessions")
export class SpeechSessionsController {
  constructor(private readonly sessions: SpeechSessionsService) {}

  /** Form fields: `audio` (the recording), `speechTopicId`, `durationSec`. Answers at once with a queued session. */
  @Post()
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: speechConfig().maxBytes, files: 1 } }))
  create(@CurrentUser() user: SessionUser, @Body() body: unknown, @UploadedFile() audio: UploadedAudio | undefined) {
    return this.sessions.create(user.id, parseCreateInput(body), audio);
  }

  /** The web app asks this every second or two while the Analyzing page is open. */
  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.sessions.get(user.id, id);
  }

  @Post(":id/retry")
  @HttpCode(202)
  retry(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.sessions.retry(user.id, id);
  }
}
