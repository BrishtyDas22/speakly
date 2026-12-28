import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient } from "./speech-ai.client";
import { NothingHeardError, SpeechAssessmentClient } from "./speech-assessment.client";
import { SpeechAudioService } from "./speech-audio.service";
import { speechReport, type ScoredPart, type SpeechReport } from "./speech-report";
import { SpeechRunQueue } from "./speech-run-queue";
import { speechConfig } from "./speech.config";
import { readSpeechWav, secondsOf, splitWav } from "./wav";

export type Assessment =
  | { status: "pending" }
  | { status: "ready"; report: SpeechReport }
  | { status: "failed" | "skipped"; message: string };

export interface ScoringJob {
  reportId: string;
  userId: string;
  audioPath: string;
  question: string;
}

/**
 * Adds the speech assessment scores to a saved Speech Analyzer report, in the background. The assessment service
 * handles one request at a time, so recordings of all learners are scored one after another.
 */
@Injectable()
export class SpeechScoringService implements OnApplicationBootstrap {
  private readonly log = new Logger("SpeechScoring");
  private readonly queue = new SpeechRunQueue(() => 1);

  constructor(
    private readonly db: PrismaService,
    private readonly audio: SpeechAudioService,
    private readonly ai: SpeechAiClient,
    private readonly client: SpeechAssessmentClient,
  ) {}

  /** A restart loses the queue, so the recordings still marked as pending are queued again. */
  async onApplicationBootstrap(): Promise<void> {
    if (!speechConfig().assessment) return;
    try {
      const waiting = await this.db.report.findMany({
        where: { type: "speech", assessment: { path: ["status"], equals: "pending" } },
        orderBy: { createdAt: "asc" },
        include: { speechSession: { include: { speechTopic: true } } },
      });
      for (const { id, userId, speechSession: session } of waiting) {
        if (!session) continue;
        const question = `${session.speechTopic.title}: ${session.speechTopic.questions.join(" ")}`;
        this.start({ reportId: id, userId, audioPath: session.audioPath, question });
      }
    } catch {
      this.log.warn("could not queue the waiting recordings again");
    }
  }

  /** Never throws: the report is already saved, and scoring must not turn a finished session into a failed one. */
  async request(job: ScoringJob): Promise<void> {
    const { assessment, maxAssessmentsPerDay } = speechConfig();
    if (!assessment) return;
    try {
      const recent = await this.db.report.findMany({
        where: { userId: job.userId, type: "speech", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        select: { assessment: true },
      });
      // a failed or skipped one does not use up the day's allowance
      const used = recent.filter((r) =>
        ["pending", "ready"].includes((r.assessment as Assessment | null)?.status ?? ""),
      );
      if (used.length >= maxAssessmentsPerDay) {
        await this.save(job.reportId, { status: "skipped", message: "That is all the scoring for today." });
        return;
      }
      await this.save(job.reportId, { status: "pending" });
      this.start(job);
    } catch (e) {
      this.log.warn(`report ${job.reportId} could not be queued: ${e instanceof Error ? e.name : "error"}`);
    }
  }

  private start(job: ScoringJob): void {
    void this.queue.run(() => this.score(job));
  }

  async score({ reportId, audioPath, question }: ScoringJob): Promise<void> {
    try {
      const wav = readSpeechWav(await this.ai.toWav(await this.audio.read(audioPath), audioPath));
      if (!wav) throw new Error("not a WAV");
      // the upload only states its length, so the real one is checked here
      if (secondsOf(wav) > speechConfig().maxSeconds + 5) {
        await this.save(reportId, { status: "failed", message: "The recording is too long to score." });
        return;
      }
      const parts: ScoredPart[] = [];
      for (const part of splitWav(wav)) {
        const result = await this.client.assess(part, question).catch((e: unknown) => {
          if (e instanceof NothingHeardError) return null;
          throw e;
        });
        parts.push({ seconds: secondsOf(part), result });
      }
      await this.save(
        reportId,
        parts.some((p) => p.result)
          ? { status: "ready", report: speechReport(parts) }
          : { status: "failed", message: "Nothing could be heard in the recording." },
      );
    } catch (e) {
      this.log.warn(`report ${reportId} was not scored: ${e instanceof Error ? e.name : "error"}`); // never the transcript
      await this.save(reportId, { status: "failed", message: "The recording could not be scored." }).catch(() =>
        this.log.error(`report ${reportId} could not be updated`),
      );
    }
  }

  private async save(id: string, assessment: Assessment) {
    await this.db.report.update({
      where: { id },
      data: { assessment },
    });
  }
}
