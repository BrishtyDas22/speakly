import { randomUUID } from "node:crypto";
import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { speechReport, type ScoredPart, type SpeechReport } from "./speech-report";
import { NothingHeardError, SpeechServiceClient } from "./speech-service.client";
import { isSpeechWav, secondsOf, splitWav } from "./wav";

export const MAX_SECONDS = 360; // all questions of a topic in one take is often 3 to 5 minutes
export const DAILY_SCORINGS = 5;

export type Job = { userId: string; createdAt: number } & (
  | { status: "PENDING" }
  | { status: "READY"; report: SpeechReport }
  | { status: "FAILED"; message: string }
);

const KEEP_MS = 24 * 60 * 60 * 1000;

/**
 * Scores Speech Analyzer recordings in the background with the speech assessment service. Jobs and daily counts are
 * kept in memory, so both start again when the API restarts. No audio is written to disk.
 */
@Injectable()
export class SpeechAssessmentService {
  private readonly log = new Logger("SpeechAssessment");
  private readonly jobs = new Map<string, Job>();
  private readonly used = new Map<string, number>();

  constructor(private readonly client: SpeechServiceClient) {}

  start(userId: string, wav: Buffer, topic: string, questions: string[]): { id: string } {
    if (!isSpeechWav(wav)) throw new BadRequestException("The recording must be a 16 kHz mono WAV file.");
    if (secondsOf(wav) > MAX_SECONDS) {
      throw new BadRequestException(`Keep the recording under ${MAX_SECONDS / 60} minutes.`);
    }

    const now = Date.now();
    for (const [id, job] of this.jobs) if (now - job.createdAt > KEEP_MS) this.jobs.delete(id);
    if ([...this.jobs.values()].some((j) => j.userId === userId && j.status === "PENDING")) {
      throw tooMany("Your last recording is still being scored.");
    }
    const today = new Date(now).toISOString().slice(0, 10);
    for (const key of this.used.keys()) if (!key.startsWith(today)) this.used.delete(key);
    const key = `${today} ${userId}`;
    const count = this.used.get(key) ?? 0;
    if (count >= DAILY_SCORINGS) throw tooMany("That is all the scoring for today.");
    this.used.set(key, count + 1);

    const id = randomUUID();
    this.jobs.set(id, { userId, createdAt: now, status: "PENDING" });
    void this.run(id, userId, wav, `${topic}: ${questions.join(" ")}`);
    return { id };
  }

  /** A learner sees only their own job. */
  find(userId: string, id: string): Job {
    const job = this.jobs.get(id);
    if (!job || job.userId !== userId) throw new NotFoundException("This recording is not being scored.");
    return job;
  }

  private async run(id: string, userId: string, wav: Buffer, question: string) {
    const base = { userId, createdAt: this.jobs.get(id)?.createdAt ?? Date.now() };
    try {
      const parts: ScoredPart[] = [];
      for (const part of splitWav(wav)) {
        const result = await this.client.assess(part, question).catch((e: unknown) => {
          if (e instanceof NothingHeardError) return null;
          throw e;
        });
        parts.push({ seconds: secondsOf(part), result });
      }
      if (parts.every((p) => !p.result)) {
        this.jobs.set(id, { ...base, status: "FAILED", message: "Nothing could be heard in the recording." });
        return;
      }
      this.jobs.set(id, { ...base, status: "READY", report: speechReport(parts) });
    } catch (e) {
      this.log.warn(`assessment failed: ${e instanceof Error ? e.name : "error"}`); // never log the transcript
      const message = "The assessment service could not score the recording.";
      this.jobs.set(id, { ...base, status: "FAILED", message });
    }
  }
}

const tooMany = (message: string) => new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
