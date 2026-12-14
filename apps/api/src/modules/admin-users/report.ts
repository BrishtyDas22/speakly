// Turns a Report row into the shape of apps/web/src/lib/types.ts. Teammates write these rows,
// so anything missing or malformed becomes empty instead of crashing the page.
import type { Report, ReportQuestion } from "../../generated/prisma/client";
import { ieltsToCefr } from "./level";

export type ReportRow = Pick<
  Report,
  | "id"
  | "userId"
  | "type"
  | "topicTitle"
  | "createdAt"
  | "durationSec"
  | "xp"
  | "level"
  | "ielts"
  | "toefl"
  | "tips"
  | "audioUrl"
  | "audioDurationSec"
  | "courseId"
  | "lessonTopicId"
> & {
  criteria: unknown;
  skills: unknown;
  toeflDetail: unknown;
  cefrDetail: unknown;
  fixes: unknown;
  feedback: unknown;
  questions: (Pick<ReportQuestion, "question" | "answered" | "audioUrl" | "durationSec" | "sampleAnswer"> & {
    transcript: unknown;
  })[]; // ordered by position
};

const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isNumber = (x: unknown) => typeof x === "number";
const isCefr = (x: unknown) => ["A1", "A2", "B1", "B2", "C1", "C2"].includes(x as string);
/** `v` when every key passes `ok`, else null. */
const whole = (v: unknown, keys: string, ok: (x: unknown) => boolean) =>
  keys.split(" ").every((k) => ok(obj(v)[k])) ? v : null;

export function toReport(row: ReportRow) {
  const fixes = obj(row.fixes);
  const hasFixes =
    ["pronunciation", "grammar", "vocabulary"].every((k) => Array.isArray(fixes[k])) &&
    list(fixes.vocabulary).every((v) => Array.isArray(obj(v).better)) &&
    Array.isArray(obj(fixes.fluency).linkers);
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    topic: row.topicTitle,
    date: row.createdAt.toISOString(),
    durationSec: row.durationSec,
    xp: row.xp,
    level: row.level ?? (row.ielts === null ? null : ieltsToCefr(row.ielts)),
    ielts: row.ielts,
    toefl: row.toefl,
    criteria: whole(row.criteria, "fluency lexical grammar pronunciation", isNumber),
    skills: whole(row.skills, "tune fluency relevance pronunciation grammar vocabulary politeness confidence", (s) =>
      isNumber(obj(s).score),
    ),
    toeflDetail: whole(row.toeflDetail, "delivery languageUse topicDevelopment", isNumber),
    cefrDetail: whole(row.cefrDetail, "range accuracy fluency coherence phonology", isCefr),
    fixes: hasFixes ? fixes : null,
    feedback: list(row.feedback).filter((p) => typeof obj(p).text === "string"),
    tips: row.tips,
    questions: row.questions.map((q) => ({
      question: q.question,
      answered: q.answered,
      audioUrl: q.audioUrl,
      durationSec: q.durationSec,
      transcript: list(q.transcript).filter((t) => typeof obj(t).text === "string"),
      sampleAnswer: q.sampleAnswer ?? undefined,
    })),
    audio: row.audioDurationSec === null ? undefined : { url: row.audioUrl, durationSec: row.audioDurationSec },
    courseId: row.courseId ?? undefined,
    topicId: row.lessonTopicId ?? undefined,
  };
}
