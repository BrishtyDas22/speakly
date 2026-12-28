import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { HttpAssessmentClient } from "../roleplay/assessment/http-assessment.client";
import { NotAssessableError } from "../roleplay/assessment/assessment.types";
import { computeReport } from "../roleplay/report.service";
import { roleplayConfig } from "../roleplay/roleplay.config";

export const MAX_SECONDS = 120; // the speech service takes at most this much audio in one call
const BYTES_PER_SECOND = 16000 * 2; // 16 kHz, 16-bit, mono

/**
 * Scores one Speech Analyzer recording (all questions of a topic answered in one take) with the speech
 * assessment service, using the same report rules as Role Play. Nothing is stored; the temp file is removed.
 */
@Injectable()
export class SpeechAssessmentService {
  private readonly log = new Logger("SpeechAssessment");

  async assess(wav: Buffer, topic: string, questions: string[]) {
    if (wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF") {
      throw new BadRequestException("The recording must be a WAV file.");
    }
    const seconds = Math.round(((wav.length - 44) / BYTES_PER_SECOND) * 10) / 10;
    if (seconds > MAX_SECONDS) throw new BadRequestException(`Keep the recording under ${MAX_SECONDS} seconds.`);

    const question = `${topic}: ${questions.join(" ")}`;
    const wavPath = join(tmpdir(), `speech-${randomUUID()}.wav`);
    await writeFile(wavPath, wav);
    try {
      const out = await new HttpAssessmentClient().assess({
        question,
        hint: "",
        listener: "colleague",
        browserTranscript: "",
        wavPath,
        seconds,
      });
      const transcript = (out.transcribe as { text?: string } | null)?.text ?? "";
      return computeReport(
        [{ position: 1, question, outcome: "done", turn: out.turn, transcript, seconds, reason: null }],
        roleplayConfig().reportWeights,
      );
    } catch (e) {
      if (e instanceof NotAssessableError) throw new BadRequestException(e.message);
      this.log.warn(`assessment failed: ${e instanceof Error ? e.name : "error"}`); // never log the transcript
      throw new ServiceUnavailableException("The assessment service could not score the recording.");
    } finally {
      await unlink(wavPath).catch(() => undefined);
    }
  }
}
