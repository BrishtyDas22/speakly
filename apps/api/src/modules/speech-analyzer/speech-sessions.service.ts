import { randomUUID } from "node:crypto";
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { SpeechAiClient, SpeechAiError } from "./speech-ai.client";
import { SpeechAudioService, type UploadedAudio } from "./speech-audio.service";
import { type CreateInput, type SessionDto, toSessionDto } from "./speech-shapes";
import { SpeechRunQueue } from "./speech-run-queue";
import { SpeechScoringService } from "./speech-scoring.service";
import { relevanceOf, xpForSession } from "./speech-xp";
import { speechConfig } from "./speech.config";

/**
 * One Speech Analyzer session: the learner uploads one recording for a topic, we answer at once with a
 * queued session, and the AI works in the background. The report is saved when the AI is done.
 */
@Injectable()
export class SpeechSessionsService implements OnApplicationBootstrap {
  private readonly log = new Logger("SpeechSessions");
  private readonly queue = new SpeechRunQueue(() => speechConfig().maxParallel);

  constructor(
    private readonly db: PrismaService,
    private readonly audio: SpeechAudioService,
    private readonly ai: SpeechAiClient,
    private readonly scoring: SpeechScoringService,
  ) {}

  /**
   * A restart stops any analysis that was running, so those sessions are failed and can be retried.
   * Sessions that were still waiting lost their place in the queue, so they are queued again.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.db.speechSession.updateMany({
        where: { status: "processing" },
        data: { status: "failed", errorCode: "INTERRUPTED", errorMessage: "The analysis was interrupted. Try again." },
      });
      const waiting = await this.db.speechSession.findMany({
        where: { status: "queued" },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      for (const { id } of waiting) this.start(id);
    } catch {
      this.log.warn("could not clean up interrupted sessions"); // the database may not be up yet
    }
  }

  async create(userId: string, input: CreateInput, file: UploadedAudio | undefined): Promise<SessionDto> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException("User not found.");
    const topic = await this.db.speechTopic.findUnique({ where: { id: input.speechTopicId } });
    if (!topic || !topic.isActive) throw new NotFoundException("Topic not found.");
    await this.checkLimits(userId); // before the audio is saved, so a refused upload leaves no file

    const id = randomUUID();
    const audioPath = await this.audio.save(id, file);
    const row = await this.db.speechSession.create({
      data: { id, userId, speechTopicId: topic.id, audioPath, durationSec: input.durationSec },
    });
    this.start(row.id);
    return toSessionDto(row);
  }

  /** One learner cannot keep the AI busy with many recordings, or farm XP with endless ones. */
  private async checkLimits(userId: string): Promise<void> {
    const { maxActivePerUser, maxPerDay } = speechConfig();
    const active = await this.db.speechSession.count({
      where: { userId, status: { in: ["queued", "processing"] } },
    });
    if (active >= maxActivePerUser) {
      throw new HttpException(
        "Your last recording is still being analysed. Please wait for it to finish.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const today = await this.db.speechSession.count({
      where: { userId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
    if (today >= maxPerDay) {
      throw new HttpException(
        "You have reached the limit of recordings for today. Please try again tomorrow.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Puts a queued session in line for the AI. Never throws: run() saves a problem on the session. */
  private start(id: string): void {
    void this.queue.run(() => this.run(id));
  }

  async get(userId: string, id: string): Promise<SessionDto> {
    const row = await this.db.speechSession.findFirst({
      where: { id, userId },
      include: { report: { include: { questions: true } } },
    });
    if (!row) throw new NotFoundException("Session not found.");
    return toSessionDto(row);
  }

  /** The learner pressed Retry on a failed session. */
  async retry(userId: string, id: string): Promise<SessionDto> {
    const moved = await this.db.speechSession.updateMany({
      where: { id, userId, status: "failed" },
      data: { status: "queued", errorCode: null, errorMessage: null, retryCount: { increment: 1 } },
    });
    if (moved.count === 0) {
      const exists = await this.db.speechSession.findFirst({ where: { id, userId }, select: { id: true } });
      if (!exists) throw new NotFoundException("Session not found.");
      throw new ConflictException("Only a failed session can be retried.");
    }
    this.start(id);
    return this.get(userId, id);
  }

  /** Runs the analysis of a queued session. Never throws: a problem is saved on the session as `failed`. */
  async run(id: string): Promise<void> {
    try {
      const claimed = await this.db.speechSession.updateMany({
        where: { id, status: "queued" },
        data: { status: "processing" },
      });
      if (claimed.count === 0) return; // someone else has it, or it is already finished

      const session = await this.db.speechSession.findUniqueOrThrow({
        where: { id },
        include: { speechTopic: true },
      });
      try {
        const analysis = await this.ai.analyze({
          audio: await this.audio.read(session.audioPath),
          filename: session.audioPath,
          topic: session.speechTopic.title,
          description: session.speechTopic.description,
          questions: session.speechTopic.questions,
        });

        const reportId = await this.db.$transaction(async (tx) => {
          const report = await tx.report.create({
            data: {
              userId: session.userId,
              type: "speech",
              topicTitle: session.speechTopic.title,
              speechTopicId: session.speechTopicId,
              durationSec: session.durationSec,
              audioDurationSec: session.durationSec,
              xp: xpForSession({
                questions: session.speechTopic.questions.length,
                relevance: relevanceOf(analysis.skills),
              }),
              level: analysis.level,
              ielts: analysis.ielts,
              toefl: analysis.toefl,
              criteria: analysis.criteria,
              skills: analysis.skills,
              toeflDetail: analysis.toeflDetail,
              cefrDetail: analysis.cefrDetail,
              fixes: analysis.fixes,
              feedback: analysis.feedback,
              timedWords: analysis.timedWords,
              questions: {
                create: session.speechTopic.questions.map((question, i) => ({
                  position: i + 1,
                  question,
                  answered: true,
                })),
              },
            },
          });
          await tx.speechSession.update({ where: { id }, data: { status: "done", reportId: report.id } });
          return report.id;
        });
        // after the report is saved: the learner does not wait for it, and it cannot fail the session
        await this.scoring.request({
          reportId,
          userId: session.userId,
          audioPath: session.audioPath,
          question: `${session.speechTopic.title}: ${session.speechTopic.questions.join(" ")}`,
        });
      } catch (e) {
        const known = e instanceof SpeechAiError;
        this.log.warn(`session ${id} failed: ${known ? e.code : e instanceof Error ? e.name : "error"}`);
        await this.db.speechSession.update({
          where: { id },
          data: {
            status: "failed",
            errorCode: known ? e.code : "INTERNAL",
            errorMessage: known ? e.message : "Something went wrong while saving the report.",
          },
        });
      }
    } catch (e) {
      this.log.error(`session ${id} could not be updated: ${e instanceof Error ? e.name : "error"}`);
    }
  }
}
