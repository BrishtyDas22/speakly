import { mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { badReport, newReport, REPORT_ID, toWebReport } from "./speech-report.shapes";
import type { UploadedAudio } from "./speech-analyzer.service";

const notFound = () =>
  new HttpException({ error: { code: "NOT_FOUND", message: "This report was not found." } }, HttpStatus.NOT_FOUND);

/** Speech Analyzer reports in the database; the recordings are files outside it. */
@Injectable()
export class SpeechReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private audioDir() {
    return resolve(process.env.SPEECH_AUDIO_DIR ?? join(process.cwd(), "storage", "speech-audio"));
  }

  async create(userId: string, json: unknown, audio?: UploadedAudio) {
    const report = newReport(json);
    const fileName = audio ? `${report.id}.${audio.mimetype.includes("mp4") ? "mp4" : "webm"}` : null;
    const jsonValue = (v: object | null) => (v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue));
    const { questions, fluency, coaching, pronunciation, timedWords, grammar, vocabulary, roleTarget, ...fields } =
      report;

    if (await this.prisma.report.findUnique({ where: { id: report.id }, select: { id: true } })) {
      throw badReport("This report is already saved.");
    }
    if (audio && fileName) {
      await mkdir(this.audioDir(), { recursive: true });
      await writeFile(join(this.audioDir(), fileName), audio.buffer);
    }
    try {
      const row = await this.prisma.report.create({
        data: {
          ...fields,
          userId,
          type: "speech",
          audioUrl: fileName,
          audioDurationSec: report.durationSec || null,
          fluency: jsonValue(fluency),
          coaching: jsonValue(coaching),
          pronunciation: jsonValue(pronunciation),
          timedWords: jsonValue(timedWords),
          grammar: jsonValue(grammar),
          vocabulary: jsonValue(vocabulary),
          roleTarget: jsonValue(roleTarget),
          questions: { create: questions },
        },
        include: { questions: true },
      });
      return toWebReport(row);
    } catch (e) {
      if (fileName) await rm(join(this.audioDir(), fileName), { force: true });
      throw e;
    }
  }

  /**
   * The learner's own reports saved by this service, newest first. Session API reports have no category and are left
   * out: this shape drops their scores, and the web lets the server copy replace its own.
   */
  async list(userId: string) {
    const rows = await this.prisma.report.findMany({
      where: { userId, type: "speech", category: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { questions: true },
    });
    return rows.map(toWebReport);
  }

  async saveCoaching(userId: string, id: string, coaching: unknown) {
    if (!coaching || typeof coaching !== "object" || Array.isArray(coaching)) {
      throw badReport("The coaching is missing.");
    }
    const { count } = await this.prisma.report.updateMany({
      where: { id, userId, type: "speech" },
      data: { coaching: coaching },
    });
    if (!count) throw notFound();
    return { saved: true };
  }

  /** Path of the recording, only for its owner. */
  async audioPath(userId: string, id: string) {
    if (!REPORT_ID.test(id)) throw notFound();
    const row = await this.prisma.report.findFirst({ where: { id, userId }, select: { audioUrl: true } });
    const path = row?.audioUrl ? join(this.audioDir(), row.audioUrl) : null;
    if (!path || !existsSync(path)) throw notFound();
    return path;
  }
}
