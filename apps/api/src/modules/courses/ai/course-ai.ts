import { BadRequestException } from "@nestjs/common";
import type { CourseInput, LessonDto } from "../course-shapes";
import { AI_RULES, LIBRARY_KINDS, type LibraryKind } from "./ai-rules";

// Pure helpers: check what the learner sends and what the AI answers. No database, no network.

// ───────────── the learner's words ─────────────

const WORD = /^[\p{L}][\p{L}'’ -]*$/u;

/** Trim, drop empty entries, remove repeats (ignoring case). The learner must give exactly 10 words. */
export function cleanWords(input: unknown): string[] {
  if (!Array.isArray(input)) throw new BadRequestException("Send the words as a list.");
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of input) {
    if (typeof raw !== "string") throw new BadRequestException("Every word must be text.");
    const word = raw.trim().replace(/\s+/g, " ");
    if (!word) continue;
    if (word.length > AI_RULES.words.maxWordLength || !WORD.test(word))
      throw new BadRequestException(`"${word.slice(0, 20)}" is not a valid word.`);
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }
  if (words.length !== AI_RULES.words.exactCount)
    throw new BadRequestException(
      `Give exactly ${AI_RULES.words.exactCount} different words (you gave ${words.length}).`,
    );
  return words;
}

export interface WordsPlan {
  name: string;
  description: string;
  lessons: { title: string; notes: string; words: string[]; questions: string[] }[];
}

export const WORDS_SCHEMA = {
  type: "OBJECT",
  properties: {
    name: { type: "STRING" },
    description: { type: "STRING" },
    lessons: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          notes: { type: "STRING" },
          words: { type: "ARRAY", items: { type: "STRING" } },
          questions: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["title", "notes", "words", "questions"],
      },
    },
  },
  required: ["name", "description", "lessons"],
};

const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

/**
 * Check the AI's course plan against the rule "exactly the learner's words". Every word appears once,
 * in one lesson; nothing extra. Returns the plan (with the learner's own spelling) or null.
 */
export function parseWordsPlan(raw: unknown, words: string[]): WordsPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as Record<string, unknown>;
  const name = text(plan.name, 80);
  const description = text(plan.description, 300);
  if (!name || !description || !Array.isArray(plan.lessons)) return null;
  if (plan.lessons.length < 1 || plan.lessons.length > AI_RULES.words.maxLessons) return null;

  const canonical = new Map(words.map((w) => [w.toLowerCase(), w]));
  const used = new Set<string>();
  const lessons: WordsPlan["lessons"] = [];
  for (const item of plan.lessons) {
    if (!item || typeof item !== "object") return null;
    const l = item as Record<string, unknown>;
    const title = text(l.title, 80);
    const notes = text(l.notes, 1500);
    if (!title || !notes || !Array.isArray(l.words) || !Array.isArray(l.questions) || l.words.length === 0) return null;

    const lessonWords: string[] = [];
    for (const w of l.words) {
      const key = typeof w === "string" ? w.trim().toLowerCase() : "";
      const own = canonical.get(key);
      if (!own || used.has(key)) return null; // a word that is not the learner's, or one used twice
      used.add(key);
      lessonWords.push(own);
    }
    const questions = l.questions.map((q) => text(q, 200)).filter((q): q is string => q !== null);
    if (questions.length !== AI_RULES.words.questionsPerLesson) return null;
    lessons.push({ title, notes, words: lessonWords, questions });
  }
  if (used.size !== canonical.size) return null; // a word is missing
  return { name, description, lessons };
}

/** Used when the AI cannot give a valid plan: one lesson with all the words, so the rule still holds. */
export function fallbackWordsPlan(words: string[]): WordsPlan {
  return {
    name: "My word practice",
    description: `A speaking course built from your ${words.length} words.`,
    lessons: [
      {
        title: "Your words",
        notes: `Today you will practise ${words.length} words: ${words.join(", ")}.\n\nRead each word aloud, think of a short sentence for it, then use all of them in one short speech.`,
        words,
        questions: [
          "Say each word aloud and explain what it means in your own words.",
          "Say one example sentence for three of your words.",
          "Give a short speech that uses all of your words.",
        ],
      },
    ],
  };
}

export function wordsCourseInput(plan: WordsPlan): CourseInput {
  return {
    name: plan.name,
    description: plan.description,
    builtWith: "ai",
    lessons: plan.lessons.map((l) => ({
      title: l.title,
      notes: l.notes,
      words: l.words,
      topics: [{ title: `Speech: ${l.title}`, questions: l.questions }],
    })),
  };
}

// ───────────── the lesson library (articles / tenses) ─────────────

export interface LibraryRequest {
  kind: LibraryKind;
  topic: string;
}

export function parseLibraryRequest(body: unknown): LibraryRequest {
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (typeof b.kind !== "string" || !(LIBRARY_KINDS as string[]).includes(b.kind))
    throw new BadRequestException(`kind must be one of: ${LIBRARY_KINDS.join(", ")}.`);
  const topic = typeof b.topic === "string" ? b.topic.trim().replace(/\s+/g, " ") : "";
  if (topic.length > AI_RULES.library.maxTopicLength)
    throw new BadRequestException(`The topic can be at most ${AI_RULES.library.maxTopicLength} characters.`);
  return { kind: b.kind as LibraryKind, topic };
}

export interface LibraryPlan {
  name: string;
  description: string;
  lessonIds: string[];
}

export const LIBRARY_SCHEMA = {
  type: "OBJECT",
  properties: {
    name: { type: "STRING" },
    description: { type: "STRING" },
    lessonIds: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["name", "description", "lessonIds"],
};

/** Only lesson ids from the offered list, each once, between 1 and 8 of them. */
export function parseLibraryPlan(raw: unknown, offeredIds: string[]): LibraryPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as Record<string, unknown>;
  const name = text(plan.name, 80);
  const description = text(plan.description, 300);
  if (!name || !description || !Array.isArray(plan.lessonIds)) return null;
  const offered = new Set(offeredIds);
  const ids = plan.lessonIds.filter((id): id is string => typeof id === "string");
  if (ids.length !== plan.lessonIds.length || new Set(ids).size !== ids.length) return null;
  if (ids.length < AI_RULES.library.minLessons || ids.length > AI_RULES.library.maxLessons) return null;
  if (!ids.every((id) => offered.has(id))) return null;
  return { name, description, lessonIds: ids };
}

/** Used when the AI cannot give a valid plan: the lessons whose title fits the topic, else the first few. */
export function fallbackLibraryPlan(kind: LibraryKind, topic: string, lessons: LessonDto[]): LibraryPlan {
  const terms = topic
    .toLowerCase()
    .split(" ")
    .filter((t) => t.length > 2);
  const fitting = terms.length ? lessons.filter((l) => terms.some((t) => l.title.toLowerCase().includes(t))) : [];
  const chosen = (fitting.length ? fitting : lessons).slice(0, 5);
  const label = AI_RULES.library.kinds[kind].label;
  return {
    name: topic ? `${topic} (${kind})` : `Learn ${label}`,
    description: `A course of video lessons about ${label}${topic ? `, about "${topic}"` : ""}.`,
    lessonIds: chosen.map((l) => l.id),
  };
}

/** Copy existing lessons into a new course. Ids are dropped, so the copies are new lessons. */
export function libraryCourseInput(plan: LibraryPlan, lessons: LessonDto[]): CourseInput {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  return {
    name: plan.name,
    description: plan.description,
    builtWith: "ai",
    lessons: plan.lessonIds.map((id) => {
      const l = byId.get(id)!;
      return {
        title: l.title,
        video: l.video,
        notes: l.notes,
        gapExercise: l.gapExercise,
        words: l.words,
        topics: l.topics.map((t) => ({ title: t.title, questions: t.questions })),
      };
    }),
  };
}
