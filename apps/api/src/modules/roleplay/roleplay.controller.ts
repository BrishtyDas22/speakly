import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { createReadStream } from "node:fs";
import type { Response } from "express";
import type { UploadedAudio } from "./audio.service";
import { CurrentUser, RequireRole } from "../auth/require-role";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayErrorFilter, RoleplayException } from "./roleplay.errors";
import { RoleplayService, type CheckpointBody, type StartBody } from "./roleplay.service";
import { TopicService } from "./topic.service";
import { WordService } from "./word.service";
import { RetryService } from "./retry.service";
import type { CurrentUserInfo } from "./roleplay.types";

/** Fields arrive as strings when the answer is sent as multipart (audio) or as JSON numbers otherwise. */
const toNumber = (value: unknown, name: string): number => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n))
    throw new RoleplayException("INVALID_REQUEST", `${name} must be a number.`, HttpStatus.BAD_REQUEST);
  return n;
};

@Controller("roleplay")
@RequireRole("user")
@UseFilters(RoleplayErrorFilter)
export class RoleplayController {
  constructor(
    private readonly service: RoleplayService,
    private readonly words: WordService,
    private readonly retries: RetryService,
    private readonly topics: TopicService,
  ) {}

  @Get("sessions/:id/retries")
  listRetries(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.retries.list(user.id, id);
  }

  @Post("sessions/:id/retries")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: roleplayConfig().audioMaxBytes, files: 1 } }))
  retry(
    @CurrentUser() user: CurrentUserInfo,
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @UploadedFile() audio?: UploadedAudio,
  ) {
    return this.retries.add(user.id, id, Number(body?.position), audio);
  }

  @Get("sessions/:id/retries/:retryId/audio")
  async retryAudio(
    @CurrentUser() user: CurrentUserInfo,
    @Param("id") id: string,
    @Param("retryId") retryId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const path = await this.retries.recording(user.id, id, Number(retryId));
    res.setHeader("Content-Type", "audio/wav");
    return new StreamableFile(createReadStream(path));
  }

  // POST: a new word costs a model request and counts towards the daily limit
  @Post("words/:word")
  @HttpCode(200)
  word(@CurrentUser() user: CurrentUserInfo, @Param("word") word: string) {
    return this.words.lookUp(user.id, word);
  }

  /** Surprise Me: the topic to suggest first and the ones the learner can switch to. */
  @Post("topic-offers")
  @HttpCode(201)
  async topicOffer(@CurrentUser() user: CurrentUserInfo) {
    const { offerId, topics } = await this.topics.createOffer(user.id);
    return {
      offerId,
      topics: topics.map((t) => ({
        id: t.id,
        title: t.title,
        situation: t.situation,
        aiRole: t.aiRole,
        userRole: t.userRole,
        listener: t.listener,
      })),
    };
  }

  @Post("sessions")
  @HttpCode(201)
  start(@CurrentUser() user: CurrentUserInfo, @Body() body: StartBody) {
    return this.service.start(user.id, body ?? ({} as StartBody));
  }

  @Get("sessions")
  list(@CurrentUser() user: CurrentUserInfo) {
    return this.service.list(user.id);
  }

  @Get("sessions/:id")
  get(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.service.get(user.id, id);
  }

  @Post("sessions/:id/answers")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: roleplayConfig().audioMaxBytes, files: 1 } }))
  answer(
    @CurrentUser() user: CurrentUserInfo,
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @UploadedFile() audio?: UploadedAudio,
  ) {
    return this.service.answer(
      user.id,
      id,
      {
        position: toNumber(body?.position, "position"),
        attempt: toNumber(body?.attempt, "attempt"),
        transcript: typeof body?.transcript === "string" ? body.transcript : "",
        durationMs: toNumber(body?.durationMs ?? 0, "durationMs"),
      },
      audio,
    );
  }

  @Post("sessions/:id/checkpoint")
  @HttpCode(200)
  checkpoint(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string, @Body() body: CheckpointBody) {
    return this.service.checkpoint(user.id, id, body ?? {});
  }

  @Post("sessions/:id/finish")
  @HttpCode(200)
  finish(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.service.finish(user.id, id);
  }

  @Post("sessions/:id/abandon")
  @HttpCode(200)
  abandon(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.service.abandon(user.id, id);
  }

  @Get("sessions/:id/result")
  result(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.service.result(user.id, id);
  }

  @Post("sessions/:id/result/refresh")
  @HttpCode(200)
  refresh(@CurrentUser() user: CurrentUserInfo, @Param("id") id: string) {
    return this.service.refresh(user.id, id);
  }

  @Get("attempts/:id/audio")
  async audio(
    @CurrentUser() user: CurrentUserInfo,
    @Param("id") id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { path, contentType } = await this.service.audioFor(user.id, id);
    res.setHeader("Content-Type", contentType);
    return new StreamableFile(createReadStream(path));
  }
}
