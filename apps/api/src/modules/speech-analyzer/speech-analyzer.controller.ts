import { Controller, HttpCode, HttpException, HttpStatus, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { RequireRole } from "../auth/require-role";
import { SpeechAnalyzerService, type UploadedAudio } from "./speech-analyzer.service";

// 10 answers in one recording is a few MB at most; 25 MB is a safe ceiling.
const MAX_AUDIO_BYTES = Number(process.env.SPEECH_AUDIO_MAX_BYTES ?? 25 * 1024 * 1024);
const AUDIO_TYPE = /^(audio\/|video\/webm)/i; // "audio/webm;codecs=opus", "audio/mp4", ...

const bad = (code: string, message: string) =>
  new HttpException({ error: { code, message } }, HttpStatus.BAD_REQUEST);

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

  @Post("pronunciation")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("audio", { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } }))
  pronunciation(@UploadedFile() audio?: UploadedAudio) {
    if (!audio) throw bad("NO_AUDIO", "No audio was sent.");
    if (!AUDIO_TYPE.test(audio.mimetype)) throw bad("BAD_AUDIO", "The file is not an audio recording.");
    return this.service.pronunciation(audio);
  }
}