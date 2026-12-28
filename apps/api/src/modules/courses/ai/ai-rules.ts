// The "memory" of the course AI: the rules that decide how it reacts. They live in code, not in the
// prompt text alone, so the answer is always checked against them. Change a rule here, bump the version.

export const AI_RULES_VERSION = 1;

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
  /** How often one learner may ask. Every try can cost up to 4 Gemini requests, so this protects the shared free quota. */
  limits: {
    coursesPerWindow: 5,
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

export function systemInstruction(mode: "words" | "library"): string {
  const own = mode === "words" ? AI_RULES.words.instructions : AI_RULES.library.instructions;
  return [...own, ...AI_RULES.common].map((line, i) => `${i + 1}. ${line}`).join("\n");
}
