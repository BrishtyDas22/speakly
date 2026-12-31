import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { RequireRole } from "../auth/require-role";
import { SpeechAnalyzerService, type CoachInput, type UploadedAudio } from "./speech-analyzer.service";

// 10 answers in one recording is a few MB at most; 25 MB is a safe ceiling.
const MAX_AUDIO_BYTES = Number(process.env.SPEECH_AUDIO_MAX_BYTES ?? 25 * 1024 * 1024);
const AUDIO_TYPE = /^(audio\/|video\/webm)/i; // "audio/webm;codecs=opus", "audio/mp4", ...

const bad = (code: string, message: string) => new HttpException({ error: { code, message } }, HttpStatus.BAD_REQUEST);

/** Checks the body of POST /speech/coach. Only the known fields are passed on. */
function coachInput(body: unknown): CoachInput {
  const { transcript, questions, level, details } = (body ?? {}) as Record<string, unknown>;
  const text = (v: unknown, max: number): v is string => typeof v === "string" && v.trim() !== "" && v.length <= max;
  if (!text(transcript, 20_000)) throw bad("BAD_REQUEST", "The transcript is missing or too long.");
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 10) {
    throw bad("BAD_REQUEST", "The questions are missing.");
  }
  if (!questions.every((q) => text(q, 500))) throw bad("BAD_REQUEST", "The questions are not valid.");
  return {
    transcript,
    questions,
    level: text(level, 2) ? level : null,
    details: details && typeof details === "object" && !Array.isArray(details) ? details : {},
  };
}

@Controller("speech")
@RequireRole("user")
export class SpeechAnalyzerController {
  constructor(private readonly service: SpeechAnalyzerService) {}

  @Post("analyze")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } }))
  analyze(@UploadedFile() audio?: UploadedAudio) {
    if (!audio) throw bad("NO_AUDIO", "No audio was sent.");
    if (!AUDIO_TYPE.test(audio.mimetype)) throw bad("BAD_AUDIO", "The file is not an audio recording.");
    return this.service.analyze(audio);
  }

  /** What was said, mistakes included, and each grammar mistake in it. Nothing is saved. */
  @Post("grammar")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } }))
  grammar(@UploadedFile() audio?: UploadedAudio) {
    if (!audio) throw bad("NO_AUDIO", "No audio was sent.");
    if (!AUDIO_TYPE.test(audio.mimetype)) throw bad("BAD_AUDIO", "The file is not an audio recording.");
    return this.service.grammar(audio);
  }

  /** What was said and the words that could be better. Nothing is saved. */
  @Post("vocabulary")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } }))
  vocabulary(@UploadedFile() audio?: UploadedAudio) {
    if (!audio) throw bad("NO_AUDIO", "No audio was sent.");
    if (!AUDIO_TYPE.test(audio.mimetype)) throw bad("BAD_AUDIO", "The file is not an audio recording.");
    return this.service.vocabulary(audio);
  }

  @Post("pronunciation")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } }))
  pronunciation(
    @UploadedFile() audio?: UploadedAudio,
    @Body("text") text?: unknown,
    @Body("readAloud") readAloud?: unknown,
  ) {
    if (!audio) throw bad("NO_AUDIO", "No audio was sent.");
    if (!AUDIO_TYPE.test(audio.mimetype)) throw bad("BAD_AUDIO", "The file is not an audio recording.");
    // `text` is set when the learner practises one word or reads sentences aloud; without it the whole recording
    // is checked against what was heard.
    const aloud = readAloud === "true";
    if (text !== undefined && (typeof text !== "string" || text.length > (aloud ? 1500 : 100))) {
      throw bad("BAD_REQUEST", "The text is not valid.");
    }
    return this.service.pronunciation(audio, text, aloud);
  }

  /** Starts the fluency coaching job. The result is read with GET coach/:jobId. */
  @Post("coach")
  @HttpCode(200)
  coach(@Body() body: unknown) {
    return this.service.startCoach(coachInput(body));
  }

  @Get("coach/:jobId")
  coachStatus(@Param("jobId") jobId: string) {
    if (!/^[a-f0-9]{32}$/.test(jobId)) throw bad("BAD_REQUEST", "Unknown coaching job.");
    return this.service.coachStatus(jobId);
  }
}
