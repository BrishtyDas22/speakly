import { BadRequestException } from "@nestjs/common";
import type { Prisma, Report, ReportQuestion, SpeechSession } from "../../generated/prisma/client";
import { speechConfig } from "./speech.config";

export interface CreateInput {
  speechTopicId: string;
  durationSec: number;
}

/** What the web app sees of a session. */
export interface SessionDto {
  id: string;
  status: SpeechSession["status"];
  speechTopicId: string;
  durationSec: number;
  errorCode: string | null;
  errorMessage: string | null;
  retryCount: number;
  reportId: string | null;
  createdAt: string;
  /** Only when status is done */
  report?: ReturnType<typeof toReportDto>;
}

export function toSessionDto(row: SpeechSession & { report?: ReportRow | null }): SessionDto {
  return {
    id: row.id,
    status: row.status,
    speechTopicId: row.speechTopicId,
    durationSec: row.durationSec,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    retryCount: row.retryCount,
    reportId: row.reportId,
    createdAt: row.createdAt.toISOString(),
    ...(row.report ? { report: toReportDto(row.report) } : {}),
  };
}

/** The form fields of an upload. Everything comes in as text. */
export function parseCreateInput(body: unknown): CreateInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const speechTopicId = typeof b.speechTopicId === "string" ? b.speechTopicId.trim() : "";
  if (!speechTopicId) throw new BadRequestException("speechTopicId is required.");

  const durationSec = Math.round(Number(b.durationSec));
  const { minSeconds, maxSeconds } = speechConfig();
  if (!Number.isFinite(durationSec) || durationSec < minSeconds || durationSec > maxSeconds) {
    throw new BadRequestException(`The recording must be between ${minSeconds} and ${maxSeconds} seconds long.`);
  }
  return { speechTopicId, durationSec };
}

/** What the AI service returns from POST /speech/analyze (only the parts we save are checked). */
export interface Analysis {
  ielts: number;
  toefl: number;
  level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  criteria: Prisma.InputJsonObject;
  skills: Prisma.InputJsonObject;
  toeflDetail: Prisma.InputJsonObject;
  cefrDetail: Prisma.InputJsonObject;
  fixes: Prisma.InputJsonObject;
  feedback: Prisma.InputJsonArray;
  timedWords: Prisma.InputJsonArray;
}

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const isObject = (v: unknown): v is Prisma.InputJsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

/** Returns the analysis, or null when the answer is not in the agreed shape. */
export function parseAnalysis(body: unknown): Analysis | null {
  if (!isObject(body)) return null;
  const { ielts, toefl, level, criteria, skills, toeflDetail, cefrDetail, fixes, feedback, timedWords } = body;
  if (typeof ielts !== "number" || typeof toefl !== "number") return null;
  if (typeof level !== "string" || !LEVELS.includes(level)) return null;
  if (!isObject(criteria) || !isObject(skills) || !isObject(toeflDetail) || !isObject(cefrDetail)) return null;
  if (!isObject(fixes) || !Array.isArray(feedback) || !Array.isArray(timedWords)) return null;
  return {
    ielts,
    toefl,
    level: level as Analysis["level"],
    criteria,
    skills,
    toeflDetail,
    cefrDetail,
    fixes,
    feedback,
    timedWords,
  };
}

/** A saved report as the web app's `Report` type (apps/web/src/lib/types.ts). `audio` is added by the browser. */
export type ReportRow = Report & { questions: ReportQuestion[] };

export function toReportDto(row: ReportRow) {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    topic: row.topicTitle,
    date: row.createdAt.toISOString(),
    durationSec: row.durationSec,
    xp: row.xp,
    audio: null,
    level: row.level,
    ielts: row.ielts,
    toefl: row.toefl,
    criteria: row.criteria,
    skills: row.skills,
    questions: [...row.questions]
      .sort((a, b) => a.position - b.position)
      .map((q) => ({
        question: q.question,
        answered: q.answered,
        audioUrl: q.audioUrl,
        durationSec: q.durationSec,
        transcript: q.transcript,
      })),
    tips: row.tips,
    toeflDetail: row.toeflDetail,
    cefrDetail: row.cefrDetail,
    fixes: row.fixes,
    feedback: row.feedback,
    timedWords: row.timedWords,
    // only when the speech assessment is switched on (see speech-scoring.service.ts)
    ...(row.assessment ? { assessment: row.assessment } : {}),
  };
}
