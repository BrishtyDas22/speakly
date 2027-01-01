import { HttpException, HttpStatus } from "@nestjs/common";

/** The report ids the web makes, e.g. "r_09a5kzx". Also used as the audio file name, so keep it strict. */
export const REPORT_ID = /^r_[a-z0-9]{4,30}$/;

const CATEGORIES = ["fluency", "grammar", "vocabulary", "pronunciation", "coherence", "idioms"];
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
type Level = (typeof LEVELS)[number];

export const badReport = (message: string) =>
  new HttpException({ error: { code: "BAD_REQUEST", message } }, HttpStatus.BAD_REQUEST);

export interface NewReport {
  id: string;
  type: "speech" | "course";
  courseId: string | null;
  lessonTopicId: string | null;
  topicTitle: string;
  createdAt: Date;
  durationSec: number;
  level: Level | null;
  category: string | null;
  tips: string[];
  questions: { position: number; question: string; answered: boolean }[];
  fluency: object | null;
  coaching: object | null;
  pronunciation: object | null;
  timedWords: object | null;
  grammar: object | null;
  vocabulary: object | null;
  roleTarget: object | null;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === "string" && v.trim() !== "" && v.length <= max;
const objectOrNull = (v: unknown) => (isObject(v) ? v : null);

/** A grammar or vocabulary result: the web reads its text, its word count and this list. */
function checkOrNull(v: unknown, list: "sentences" | "items") {
  return isObject(v) && typeof v.text === "string" && typeof v.wordCount === "number" && Array.isArray(v[list])
    ? v
    : null;
}

/** Only the four known fields, each of the right type. */
function roleTargetOrNull(v: unknown) {
  if (!isObject(v) || !text(v.role, 60)) return null;
  const { role, level, fluencyBand, pronunciation } = v;
  if (!text(level, 20) || typeof fluencyBand !== "number" || typeof pronunciation !== "number") return null;
  return { role, level, fluencyBand, pronunciation };
}

/** Checks the JSON the web sends and keeps only the fields the database has. */
export function newReport(json: unknown): NewReport {
  let body: unknown;
  try {
    body = typeof json === "string" ? JSON.parse(json) : null;
  } catch {
    body = null;
  }
  if (!isObject(body)) throw badReport("The report is missing.");
  const { id, topic, date, durationSec, level, category, tips, questions, timedWords } = body;

  if (typeof id !== "string" || !REPORT_ID.test(id)) throw badReport("The report id is not valid.");
  if (!text(topic, 300)) throw badReport("The topic is missing.");
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 10) {
    throw badReport("The questions are missing.");
  }
  const createdAt = new Date(typeof date === "string" ? date : "");

  const course = body.type === "course";
  if (course && !(text(body.courseId, 40) && text(body.topicId, 40))) throw badReport("The course topic is missing.");

  return {
    id,
    type: course ? "course" : "speech",
    courseId: course ? (body.courseId as string) : null,
    lessonTopicId: course ? (body.topicId as string) : null,
    topicTitle: topic,
    createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
    durationSec: typeof durationSec === "number" && durationSec > 0 ? Math.round(durationSec) : 0,
    level: LEVELS.find((l) => l === level) ?? null,
    // A course topic is a fluency practice; the category also marks the report as one the web saved.
    category: typeof category === "string" && CATEGORIES.includes(category) ? category : course ? "fluency" : null,
    tips: Array.isArray(tips) ? tips.filter((t) => text(t, 1000)).slice(0, 30) : [],
    questions: questions.map((q: unknown, position) => {
      if (!isObject(q) || !text(q.question, 500)) throw badReport("The questions are not valid.");
      return { position, question: q.question, answered: q.answered !== false };
    }),
    fluency: objectOrNull(body.fluency),
    coaching: objectOrNull(body.coaching),
    pronunciation: objectOrNull(body.pronunciation),
    timedWords: Array.isArray(timedWords) ? timedWords : null,
    grammar: checkOrNull(body.grammar, "sentences"),
    vocabulary: checkOrNull(body.vocabulary, "items"),
    roleTarget: roleTargetOrNull(body.roleTarget),
  };
}

export interface ReportRow {
  id: string;
  type?: string;
  courseId?: string | null;
  lessonTopicId?: string | null;
  userId: string;
  topicTitle: string;
  createdAt: Date;
  durationSec: number;
  xp: number;
  level: string | null;
  audioUrl: string | null;
  audioDurationSec: number | null;
  category: string | null;
  tips: string[];
  fluency: unknown;
  coaching: unknown;
  pronunciation: unknown;
  timedWords: unknown;
  grammar?: unknown;
  vocabulary?: unknown;
  roleTarget?: unknown;
  questions: { position: number; question: string; answered: boolean }[];
}

/** A database row in the shape of `Report` in apps/web/src/lib/types.ts. */
export function toWebReport(row: ReportRow) {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type === "course" ? ("course" as const) : ("speech" as const),
    courseId: row.courseId ?? undefined,
    topicId: row.lessonTopicId ?? undefined,
    topic: row.topicTitle,
    date: row.createdAt.toISOString(),
    durationSec: row.durationSec,
    xp: row.xp,
    level: row.level,
    ielts: null,
    toefl: null,
    criteria: null,
    skills: null,
    questions: [...row.questions]
      .sort((a, b) => a.position - b.position)
      .map((q) => ({ question: q.question, answered: q.answered, audioUrl: null, durationSec: 0, transcript: [] })),
    tips: row.tips,
    category: row.category ?? undefined,
    fluency: row.fluency ?? undefined,
    coaching: row.coaching ?? undefined,
    pronunciation: row.pronunciation ?? null,
    timedWords: row.timedWords ?? null,
    grammar: row.grammar ?? undefined,
    vocabulary: row.vocabulary ?? undefined,
    roleTarget: row.roleTarget ?? undefined,
    audio: row.audioDurationSec
      ? {
          // The file name stays on the server; the browser gets the address of the download route.
          url: row.audioUrl ? `/api/speech/reports/${row.id}/audio` : null,
          durationSec: row.audioDurationSec,
        }
      : null,
    toeflDetail: null,
    cefrDetail: null,
    fixes: null,
    feedback: null,
  };
}
