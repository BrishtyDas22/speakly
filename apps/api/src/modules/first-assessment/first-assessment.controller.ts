import { Controller, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { SessionUser } from "../auth/auth.service";
import { CurrentUser, RequireRole } from "../auth/require-role";
import { FirstAssessmentService } from "./first-assessment.service";
import type { Recording } from "./speech.client";

// 40 seconds of speech is well under this.
const MAX_BYTES = 8 * 1024 * 1024;

/** Learners only, and always the logged-in one: no user id is read from the URL. */
@RequireRole("user")
@Controller("assessment")
export class FirstAssessmentController {
  constructor(private readonly service: FirstAssessmentService) {}

  @Get("me")
  me(@CurrentUser() user: SessionUser) {
    return this.service.state(user.id);
  }

  /** Form field `audio`. `index` is the question number, from 0. */
  @Post("answers/:index")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_BYTES, files: 1 } }))
  answer(@CurrentUser() user: SessionUser, @Param("index") index: string, @UploadedFile() audio?: Recording) {
    return this.service.answer(user.id, index, audio);
  }

  @Post("finish")
  @HttpCode(200)
  finish(@CurrentUser() user: SessionUser) {
    return this.service.finish(user.id);
  }
}
