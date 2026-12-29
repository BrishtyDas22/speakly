// The "memory" of the course AI: the rules that decide how it reacts. They live in code, not in the
// prompt text alone, so the answer is always checked against them. Change a rule here, bump the version.

export const AI_RULES_VERSION = 2;

export const AI_RULES = {
  /** The learner gives their own words; the course is built from exactly those words. */
  words: {
    exactCount: 10,
    maxWordLength: 40,
    maxLessons: 5,
    questionsPerLesson: 3,
    instructions: [
      "Build a short English speaking course from the learner's words.",
      "Use every given word exactly once across all lessons. Never add a word, never leave one out.",
      "Group related words into 1 to 5 lessons. Give each lesson a clear title.",
      "Each lesson gets a short written explanation (2 to 4 sentences) that helps the learner use its words.",
      "Each lesson gets exactly 3 speaking questions that make the learner use the lesson's words.",
      "Write for an English learner: simple, friendly sentences.",
    ],
  },
  /** The learner picks "article" or "tense"; the course is made from lessons that already exist. */
  library: {
    kinds: {
      article: { courseIds: ["g-articles"], label: "articles (a, an, the)" },
      tense: { courseIds: ["g-tenses"], label: "verb tenses" },
    },
    maxTopicLength: 80,
    minLessons: 1,
    maxLessons: 8,
    instructions: [
      "Build a course by choosing lessons from the list you are given. Only use lesson ids from that list.",
      "Never invent a lesson, a video or a link. You may only choose and order existing lessons.",
      "Put easier lessons first. Choose between 1 and 8 lessons that fit the learner's request.",
      "Give the course a short name and a one-sentence description.",
    ],
  },
  /** An admin chats with the AI to draft or change a course. The AI only drafts: the admin reviews and saves. */
  admin: {
    /** A new course. A course that is already being edited may be longer (see `maxLessonsFor`). */
    maxLessons: 8,
    /** No course grows past this, even when the admin keeps asking for more lessons. */
    maxLessonsInEdit: 30,
    maxTopicsPerLesson: 3,
    minQuestionsPerTopic: 2,
    maxQuestionsPerTopic: 5,
    maxNotesLength: 1500,
    maxPromptLength: 800,
    wordPracticeCount: 10,
    instructions: [
      "You help an admin design an English speaking course. Always answer with the whole course as it should be after the change.",
      "If a current draft is given, change only what the admin asks and keep everything else exactly as it is, including every lessonId and topicId. New lessons and new topics get an empty id.",
      "A new course has 1 to 8 lessons. When a current draft is given, keep all its lessons (unless the admin asks to remove some) and add the new ones; a course never has more than 30 lessons. Each lesson has a title, a written explanation of 2 to 4 sentences, and 1 to 3 topics. Each topic has 2 to 5 speaking questions.",
      "Each lesson has a fill-in-the-gaps text: a short paragraph of 2 to 4 sentences with 3 to 5 gaps. Write every gap as [right|wrong|wrong] with 2 or 3 options and the right answer first.",
      "Give a lesson word practice only when it teaches vocabulary: exactly 10 different words. Otherwise leave its words empty.",
      "Never invent a video, a link or a website. The admin adds videos by hand.",
      "Match the level the admin names (A1 to C1). If none is named, write for B1.",
      "In reply, tell the admin in one or two short sentences what you did.",
    ],
  },
  /** How often one learner may ask. Every try can cost up to 4 Gemini requests, so this protects the shared free quota. */
  limits: {
    coursesPerWindow: 5,
    /** Admin chat messages per hour, per admin. */
    adminDraftsPerWindow: 20,
    windowMinutes: 60,
  },
  common: [
    "Answer only in the JSON format you are asked for.",
    "Do not include personal data, links or unsafe content.",
    "If the request is not about learning English, build the closest safe English-learning course.",
  ],
} as const;

export type LibraryKind = keyof typeof AI_RULES.library.kinds;

export const LIBRARY_KINDS = Object.keys(AI_RULES.library.kinds) as LibraryKind[];

export function systemInstruction(mode: "words" | "library" | "admin"): string {
  const own = AI_RULES[mode].instructions;
  return [...own, ...AI_RULES.common].map((line, i) => `${i + 1}. ${line}`).join("\n");
}
