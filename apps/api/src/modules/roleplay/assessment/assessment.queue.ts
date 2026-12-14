import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { Prisma } from "../../../generated/prisma/client";
import { AudioService } from "../audio.service";
import { PrismaService } from "../prisma.service";
import { ReportService } from "../report.service";
import { roleplayConfig } from "../roleplay.config";
import { ASSESSMENT_CLIENT, AssessmentClient, NotAssessableError, RetryableAssessmentError } from "./assessment.types";

const MAX_RETRIES = 2;

type JobWithContext = Prisma.RoleplayAssessmentJobGetPayload<{
  include: { attempt: { include: { turn: true } } };
}>;

/**
 * Assessment jobs run ONE AT A TIME, oldest first (the assessment service handles one request at a time).
 * The state lives in the database, so jobs survive a restart: jobs that were mid-way go back to "pending".
 * The learner never waits for this; a failed job only shows up as a gap in the report.
 *
 * There is NO timer: the database is queried only when there is work (once at start to resume old jobs, and
 * when a job is created via `kick()`), so an idle backend does not keep a serverless database (Neon) awake.
 */
@Injectable()
export class AssessmentQueue implements OnModuleInit {
  private readonly log = new Logger("AssessmentQueue");
  private busy = false;
  /** A job was created while the queue was running; look again before stopping. */
  private again = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audio: AudioService,
    private readonly reports: ReportService,
    @Inject(ASSESSMENT_CLIENT) private readonly client: AssessmentClient,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.prisma.roleplayAssessmentJob.updateMany({
        where: { status: { in: ["converting", "transcribing", "scoring"] } },
        data: { status: "pending" },
      });
    } catch {
      this.log.warn("Could not resume assessment jobs (is the database up and migrated?).");
    }
    this.log.log(`assessment mode: ${roleplayConfig().assessmentMode}`);
    void this.tick(); // resume jobs that were left over from the last run
  }

  /** Call after a job was created: the queue starts right away. */
  kick(): void {
    void this.tick();
  }

  private async tick(): Promise<void> {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      do {
        this.again = false;
        await this.drain();
      } while (this.again);
    } catch (e) {
      this.log.warn(`queue tick failed: ${e instanceof Error ? e.name : "error"}`);
    } finally {
      this.busy = false;
    }
  }

  private async drain(): Promise<void> {
    for (;;) {
      const job = await this.prisma.roleplayAssessmentJob.findFirst({
        where: { status: "pending" },
        orderBy: { createdAt: "asc" },
        include: { attempt: { include: { turn: true } } },
      });
      if (!job) break;
      await this.run(job);
    }
  }

  private async setStatus(id: string, status: "converting" | "transcribing" | "scoring"): Promise<void> {
    await this.prisma.roleplayAssessmentJob.update({ where: { id }, data: { status } });
  }

  private async finish(
    job: JobWithContext,
    data: { status: "done" | "failed" | "not_assessed"; error?: string; transcribe?: unknown; turn?: unknown },
  ): Promise<void> {
    await this.prisma.roleplayAssessmentJob.update({
      where: { id: job.id },
      data: {
        status: data.status,
        error: data.error ?? null,
        transcribeResult: data.transcribe ?? undefined,
        turnResult: data.turn ?? undefined,
        finishedAt: new Date(),
      },
    });
    this.log.log(
      `job ${job.id} turn ${job.attempt.turn.position}: ${data.status}${data.error ? ` (${data.error})` : ""}`,
    );
    await this.reports.buildIfReady(job.attempt.turn.sessionId);
  }

  private async run(job: JobWithContext): Promise<void> {
    const attempt = job.attempt;
    const turn = attempt.turn;
    try {
      let wavPath: string | null = null;
      const seconds = attempt.durationS ?? 0;

      if (this.client.needsAudio) {
        await this.setStatus(job.id, "converting");
        if (!attempt.audioKey)
          return await this.finish(job, { status: "not_assessed", error: "There is no audio for this answer." });
        if (!(await this.audio.ffmpegAvailable())) {
          return await this.finish(job, { status: "failed", error: "ffmpeg is not installed on the backend machine." });
        }
        if (seconds < 0.6 || seconds > 120) {
          return await this.finish(job, {
            status: "not_assessed",
            error: `Audio length ${seconds.toFixed(1)} s is outside 0.6-120 s.`,
          });
        }
        const wavKey = await this.audio.toWav(attempt.audioKey);
        await this.prisma.roleplayAttempt.update({ where: { id: attempt.id }, data: { wavKey } });
        wavPath = this.audio.absolute(wavKey);
      }

      await this.setStatus(job.id, "transcribing");
      await this.setStatus(job.id, "scoring");
      const out = await this.client.assess({
        question: attempt.aiQuestion,
        hint: attempt.hint ?? turn.hint ?? "",
        listener: attempt.listener ?? turn.listener ?? "friend",
        browserTranscript: attempt.transcript ?? "",
        wavPath,
        seconds,
      });
      await this.finish(job, { status: "done", transcribe: out.transcribe, turn: out.turn });
    } catch (e) {
      if (e instanceof NotAssessableError) {
        await this.finish(job, { status: "not_assessed", error: e.message });
      } else if (e instanceof RetryableAssessmentError && job.retries < MAX_RETRIES) {
        await this.prisma.roleplayAssessmentJob.update({
          where: { id: job.id },
          data: { status: "pending", retries: { increment: 1 }, error: e.message },
        });
        await new Promise((r) => setTimeout(r, 5000 * (job.retries + 1))); // back off, then the loop picks it up again
      } else {
        await this.finish(job, { status: "failed", error: e instanceof Error ? e.message : "unknown error" });
      }
    }
  }
}
