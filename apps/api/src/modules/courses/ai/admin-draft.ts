import { randomUUID } from "node:crypto";
import { BadRequestException } from "@nestjs/common";
import { parseCourseInput, type LessonVideoDto } from "../course-shapes";
import { AI_RULES } from "./ai-rules";

// Pure helpers for the admin chat: check what the admin sends and what the AI answers.
// The AI only drafts. Nothing here touches the database; the admin reviews the draft and saves it.

export interface DraftTopic {
  id: string;
  title: string;
  questions: string[];
}

export interface DraftLesson {
  id: string;
  title: string;
  topics: DraftTopic[];
  video?: LessonVideoDto;
  notes?: string;
  gapExercise?: string;
  words?: string[];
}

/** The same shape as `CourseDraft` in the web app (apps/web/src/lib/mock/api.ts). */
export interface AdminDraft {
  id?: string;
  name: string;
  description: string;
  lessons: DraftLesson[];
}

export interface AdminReply {
  reply: string;
  draft: AdminDraft;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

// ───────────── what the admin sends ─────────────

/** The admin's message and the draft they are looking at (null for the first message). */
export function parseAdminRequest(body: unknown): { prompt: string; draft: AdminDraft | null } {
  if (!isObject(body)) throw new BadRequestException("Send the message as JSON.");
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) throw new BadRequestException("Write what you want the AI to do.");
  if (prompt.length > AI_RULES.admin.maxPromptLength)
    throw new BadRequestException(`Keep the message under ${AI_RULES.admin.maxPromptLength} characters.`);
  return { prompt, draft: body.draft == null ? null : parseSentDraft(body.draft) };
}

/** The draft comes from the admin's browser, so it is checked before it is shown to the AI. */
function parseSentDraft(raw: unknown): AdminDraft {
  const bad = () => new BadRequestException("The draft is not valid.");
  if (!isObject(raw) || !Array.isArray(raw.lessons) || raw.lessons.length > 50) throw bad();
  const lessons = raw.lessons.map((l): DraftLesson => {
    if (!isObject(l) || typeof l.id !== "string" || typeof l.title !== "string" || !Array.isArray(l.topics))
      throw bad();
    const video = isObject(l.video) && typeof l.video.youtubeId === "string" ? l.video : undefined;
    return {
      id: l.id,
      title: l.title.slice(0, 200),
      notes: typeof l.notes === "string" ? l.notes.slice(0, 5000) : undefined,
      gapExercise: typeof l.gapExercise === "string" ? l.gapExercise.slice(0, 2000) : undefined,
      words: Array.isArray(l.words)
        ? l.words.filter((w): w is string => typeof w === "string").slice(0, 20)
        : undefined,
      video: video
        ? { youtubeId: String(video.youtubeId), title: typeof video.title === "string" ? video.title : "" }
        : undefined,
      topics: l.topics.slice(0, 20).map((t): DraftTopic => {
        if (!isObject(t) || typeof t.id !== "string" || typeof t.title !== "string" || !Array.isArray(t.questions))
          throw bad();
        return {
          id: t.id,
          title: t.title.slice(0, 200),
          questions: t.questions.filter((q): q is string => typeof q === "string").slice(0, 20),
        };
      }),
    };
  });
  return {
    id: typeof raw.id === "string" ? raw.id : undefined,
    name: typeof raw.name === "string" ? raw.name.slice(0, 120) : "",
    description: typeof raw.description === "string" ? raw.description.slice(0, 1000) : "",
    lessons,
  };
}

/** What the AI sees of the current draft. Videos are left out: the AI never changes them. */
export function draftForPrompt(draft: AdminDraft): string {
  return JSON.stringify({
    name: draft.name,
    description: draft.description,
    lessons: draft.lessons.map((l) => ({
      lessonId: l.id,
      title: l.title,
      notes: l.notes ?? "",
      gapExercise: l.gapExercise ?? "",
      words: l.words ?? [],
      topics: l.topics.map((t) => ({ topicId: t.id, title: t.title, questions: t.questions })),
    })),
  });
}

// ───────────── what the AI answers ─────────────

export const ADMIN_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    name: { type: "STRING" },
    description: { type: "STRING" },
    lessons: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          lessonId: { type: "STRING" },
          title: { type: "STRING" },
          notes: { type: "STRING" },
          gapExercise: { type: "STRING" },
          words: { type: "ARRAY", items: { type: "STRING" } },
          topics: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                topicId: { type: "STRING" },
                title: { type: "STRING" },
                questions: { type: "ARRAY", items: { type: "STRING" } },
              },
              required: ["topicId", "title", "questions"],
            },
          },
        },
        required: ["lessonId", "title", "notes", "gapExercise", "words", "topics"],
      },
    },
  },
  required: ["reply", "name", "description", "lessons"],
};

const newId = (prefix: string) => `${prefix}_${randomUUID().slice(0, 8)}`;

/** A new course has up to `maxLessons`; an existing draft may grow by 4 lessons at a time, up to `maxLessonsInEdit`. */
export function maxLessonsFor(previous: AdminDraft | null): number {
  const rules = AI_RULES.admin;
  if (!previous) return rules.maxLessons;
  return Math.min(rules.maxLessonsInEdit, Math.max(rules.maxLessons, previous.lessons.length + 4));
}

/**
 * Check the AI's answer against AI_RULES.admin and turn it into a draft, or return null if a rule is broken.
 * - Lesson and topic ids are kept only when they were in the draft the admin sent (and used once); everything else is new.
 * - Videos always come from the old draft, by lesson id. The AI cannot add, change or move a video.
 * - The lesson text is finally checked by the same rules as saving a course (gaps like [plays|play], lengths).
 */
export function parseAdminAnswer(raw: unknown, previous: AdminDraft | null): AdminReply | null {
  if (!isObject(raw) || !Array.isArray(raw.lessons)) return null;
  const rules = AI_RULES.admin;
  const reply = str(raw.reply, 600);
  const name = str(raw.name, 120);
  if (!reply || !name) return null;
  if (raw.lessons.length < 1 || raw.lessons.length > maxLessonsFor(previous)) return null;

  const oldLessons = new Map((previous?.lessons ?? []).map((l) => [l.id, l]));
  const usedLessons = new Set<string>();
  const usedTopics = new Set<string>();

  const lessons: DraftLesson[] = [];
  for (const item of raw.lessons) {
    if (!isObject(item) || !Array.isArray(item.topics)) return null;
    const title = str(item.title, 200);
    const notes = str(item.notes, rules.maxNotesLength);
    const gapExercise = str(item.gapExercise, 2000);
    if (!title || !notes || !gapExercise) return null;
    if (item.topics.length < 1 || item.topics.length > rules.maxTopicsPerLesson) return null;

    const old = typeof item.lessonId === "string" ? oldLessons.get(item.lessonId) : undefined;
    const keep = old && !usedLessons.has(old.id) ? old : undefined;
    if (keep) usedLessons.add(keep.id);
    const oldTopics = new Set(keep?.topics.map((t) => t.id));

    const topics: DraftTopic[] = [];
    for (const t of item.topics) {
      if (!isObject(t) || !Array.isArray(t.questions)) return null;
      const topicTitle = str(t.title, 200);
      const questions = t.questions.map((q) => str(q, 500));
      if (!topicTitle) return null;
      if (questions.length < rules.minQuestionsPerTopic || questions.length > rules.maxQuestionsPerTopic) return null;
      if (questions.some((q) => q === null)) return null;
      const keepTopic = typeof t.topicId === "string" && oldTopics.has(t.topicId) && !usedTopics.has(t.topicId);
      const id = keepTopic ? (t.topicId as string) : newId("t");
      usedTopics.add(id);
      topics.push({ id, title: topicTitle, questions: questions as string[] });
    }

    // Word practice is exactly 10 different words or nothing; a wrong count is dropped, not an error.
    const words = Array.isArray(item.words) ? item.words.map((w) => str(w, 40)).filter((w): w is string => !!w) : [];
    const distinct = new Set(words.map((w) => w.toLowerCase()));
    const wordPractice = words.length === rules.wordPracticeCount && distinct.size === words.length ? words : undefined;

    lessons.push({
      id: keep?.id ?? newId("l"),
      title,
      topics,
      ...(keep?.video ? { video: keep.video } : {}),
      notes,
      gapExercise,
      ...(wordPractice ? { words: wordPractice } : {}),
    });
  }

  const description = str(raw.description, 1000) ?? "";
  const draft: AdminDraft = { ...(previous?.id ? { id: previous.id } : {}), name, description, lessons };

  // Last check: exactly what saving the course would check (gap format, lengths).
  try {
    parseCourseInput({ name, description, builtWith: "ai", lessons });
  } catch {
    return null;
  }
  return { reply, draft };
}
