import { BadRequestException } from "@nestjs/common";
import type { Cefr, Prisma } from "../../generated/prisma/client";

// Response shapes: the same as Course / Lesson / Topic in apps/web/src/lib/types.ts,
// so the web app can switch from mock data to this API without changes.

export interface TopicDto {
  id: string;
  title: string;
  questions: string[];
}

export interface LessonVideoDto {
  youtubeId: string;
  title: string;
}

export interface LessonDto {
  id: string;
  title: string;
  topics: TopicDto[];
  video?: LessonVideoDto;
  /** Written explanation, plain text (blank line = new paragraph). */
  notes?: string;
  /** Fill-in-the-gaps text. Each gap is written [right|wrong|wrong], right answer first. */
  gapExercise?: string;
  /** Word practice: the learner gets these words and gives a short speech that uses them. */
  words?: string[];
}

export interface CourseDto {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  builtWith: "ai" | "composed";
  lessons: LessonDto[];
  assignedUserIds: string[];
  assignedTeamIds: string[];
}

export interface CourseProgressDto extends CourseDto {
  done: number;
  total: number;
  topicStatus: Record<string, { reportId: string; level: Cefr | null }>;
}

/** What the admin sends when saving a course. Ids are kept for existing lessons and topics. */
export interface CourseInput {
  name: string;
  description: string;
  builtWith: "ai" | "composed";
  lessons: {
    id?: string;
    title: string;
    video?: LessonVideoDto;
    notes?: string;
    gapExercise?: string;
    words?: string[];
    topics: { id?: string; title: string; questions: string[] }[];
  }[];
}

export const courseInclude = {
  lessons: {
    orderBy: { position: "asc" },
    include: { topics: { orderBy: { position: "asc" } }, gapExercise: true, wordPractice: true },
  },
  userAssignments: { select: { userId: true } },
  teamAssignments: { select: { teamId: true } },
} satisfies Prisma.CourseInclude;

export type CourseRow = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

// ───────────── YouTube links (Lesson.videoUrl stores a URL, the web app uses the id) ─────────────

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function videoUrlFor(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

export function youtubeIdFrom(url: string): string | null {
  const m = /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/.exec(url);
  return m ? m[1] : null;
}

// ───────────── database row → response ─────────────

export function toCourseDto(row: CourseRow): CourseDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    builtWith: row.source,
    lessons: row.lessons.map((l) => {
      const youtubeId = l.videoUrl ? youtubeIdFrom(l.videoUrl) : null;
      return {
        id: l.id,
        title: l.title,
        topics: l.topics.map((t) => ({ id: t.id, title: t.title, questions: t.questions })),
        // A video without its own title shows the lesson title.
        ...(youtubeId ? { video: { youtubeId, title: l.videoTitle || l.title } } : {}),
        ...(l.notes ? { notes: l.notes } : {}),
        ...(l.gapExercise ? { gapExercise: l.gapExercise.text } : {}),
        ...(l.wordPractice?.words.length ? { words: l.wordPractice.words } : {}),
      };
    }),
    assignedUserIds: row.userAssignments.map((a) => a.userId),
    assignedTeamIds: row.teamAssignments.map((a) => a.teamId),
  };
}

/** Adds the learner's progress. `reports` must be oldest first, so the newest report of a topic wins. */
export function withProgress(
  course: CourseDto,
  reports: { id: string; lessonTopicId: string | null; level: Cefr | null }[],
): CourseProgressDto {
  const ids = new Set(course.lessons.flatMap((l) => l.topics.map((t) => t.id)));
  const topicStatus: CourseProgressDto["topicStatus"] = {};
  for (const r of reports) {
    if (r.lessonTopicId && ids.has(r.lessonTopicId)) topicStatus[r.lessonTopicId] = { reportId: r.id, level: r.level };
  }
  return { ...course, done: Object.keys(topicStatus).length, total: ids.size, topicStatus };
}

// ───────────── request checks ─────────────

function fail(message: string): never {
  throw new BadRequestException(message);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function text(v: unknown, field: string, max: number, required = true): string {
  if (typeof v !== "string") fail(`${field} must be text.`);
  const s = v.trim();
  if (required && !s) fail(`${field} is required.`);
  if (s.length > max) fail(`${field} must be at most ${max} characters.`);
  return s;
}

function list(v: unknown, field: string, max: number): unknown[] {
  if (!Array.isArray(v)) fail(`${field} must be a list.`);
  if (v.length > max) fail(`${field} can have at most ${max} items.`);
  return v;
}

/** Anything in square brackets with a | in it is meant as a gap, like [plays|play]. */
const GAP_LIKE = /\[[^[\]]*\|[^[\]]*\]/g;
/** A real gap: at least two options, and every option has a letter or digit-like character, not only spaces. */
const GAP_OK = /^\[[^[\]|]*[^\s[\]|][^[\]|]*(?:\|[^[\]|]*[^\s[\]|][^[\]|]*)+\]$/;

const MAX_WORDS = 20;

/** The words of a word practice: trimmed, no empty ones, and a word is kept once (ignoring capital letters). */
function parseWords(v: unknown, at: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const [i, w] of list(v ?? [], `${at} words`, MAX_WORDS).entries()) {
    const word = text(w, `${at} word ${i + 1}`, 40);
    if (!seen.has(word.toLowerCase())) {
      seen.add(word.toLowerCase());
      words.push(word);
    }
  }
  return words;
}

function optionalId(v: unknown): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}

export function parseCourseInput(body: unknown): CourseInput {
  if (!isObject(body)) fail("Send the course as JSON.");
  const builtWith = body.builtWith ?? "composed";
  if (builtWith !== "ai" && builtWith !== "composed") fail('builtWith must be "ai" or "composed".');

  const lessons = list(body.lessons, "lessons", 50).map((l, li) => {
    const at = `Lesson ${li + 1}`;
    if (!isObject(l)) fail(`${at} is not valid.`);
    let video: LessonVideoDto | undefined;
    if (l.video !== undefined && l.video !== null) {
      if (!isObject(l.video) || typeof l.video.youtubeId !== "string" || !YOUTUBE_ID.test(l.video.youtubeId)) {
        fail(`${at}: the video needs an 11-character YouTube id.`);
      }
      video = { youtubeId: l.video.youtubeId, title: text(l.video.title ?? "", `${at} video title`, 200, false) };
    }
    const topics = list(l.topics, `${at} topics`, 20).map((t, ti) => {
      const tat = `${at}, topic ${ti + 1}`;
      if (!isObject(t)) fail(`${tat} is not valid.`);
      return {
        id: optionalId(t.id),
        title: text(t.title, `${tat} title`, 200),
        questions: list(t.questions, `${tat} questions`, 20).map((q, qi) => text(q, `${tat} question ${qi + 1}`, 500)),
      };
    });
    const notes = text(l.notes ?? "", `${at} notes`, 5000, false);
    const gapExercise = text(l.gapExercise ?? "", `${at} fill-in-the-gaps text`, 2000, false);
    const gaps = gapExercise.match(GAP_LIKE) ?? [];
    if (gapExercise && gaps.length === 0) {
      fail(`${at}: the fill-in-the-gaps text needs at least one gap written like [plays|play].`);
    }
    if (gaps.some((g) => !GAP_OK.test(g))) {
      fail(`${at}: every gap needs at least two options and none can be empty, like [plays|play].`);
    }
    const words = parseWords(l.words, at);
    return {
      id: optionalId(l.id),
      title: text(l.title, `${at} title`, 200),
      video,
      notes: notes || undefined,
      gapExercise: gapExercise || undefined,
      words: words.length ? words : undefined,
      topics,
    };
  });

  return {
    name: text(body.name, "Course name", 120),
    description: text(body.description ?? "", "Description", 1000, false),
    builtWith,
    lessons,
  };
}

export function parseAssignInput(body: unknown): { userIds: string[]; teamIds: string[] } {
  if (!isObject(body)) fail("Send userIds and teamIds as JSON.");
  const ids = (v: unknown, field: string) => [
    ...new Set(list(v ?? [], field, 1000).map((x) => (typeof x === "string" && x ? x : fail(`${field} must be ids.`)))),
  ];
  return { userIds: ids(body.userIds, "userIds"), teamIds: ids(body.teamIds, "teamIds") };
}
