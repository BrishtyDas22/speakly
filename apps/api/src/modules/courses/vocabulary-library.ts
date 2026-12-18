// A vocabulary course for word practice: 8 themes, one lesson each, 10 words per lesson.
// The same list is in apps/web/src/app/app/courses/_data/vocabulary-library.ts (mock data): keep them in sync.

export const VOCABULARY_THEMES: { id: string; title: string; words: string[] }[] = [
  {
    id: "travel",
    title: "Travel",
    words: [
      "airport",
      "passport",
      "luggage",
      "ticket",
      "journey",
      "destination",
      "delay",
      "reservation",
      "souvenir",
      "itinerary",
    ],
  },
  {
    id: "food",
    title: "Food and restaurants",
    words: [
      "menu",
      "appetizer",
      "delicious",
      "recipe",
      "ingredient",
      "waiter",
      "bill",
      "spicy",
      "vegetarian",
      "dessert",
    ],
  },
  {
    id: "work",
    title: "Work",
    words: [
      "deadline",
      "meeting",
      "colleague",
      "salary",
      "promotion",
      "project",
      "schedule",
      "interview",
      "resume",
      "manager",
    ],
  },
  {
    id: "health",
    title: "Health",
    words: [
      "symptom",
      "medicine",
      "appointment",
      "exercise",
      "healthy",
      "injury",
      "prescription",
      "recover",
      "allergy",
      "diet",
    ],
  },
  {
    id: "shopping",
    title: "Shopping",
    words: [
      "discount",
      "receipt",
      "refund",
      "customer",
      "bargain",
      "cashier",
      "brand",
      "warranty",
      "afford",
      "exchange",
    ],
  },
  {
    id: "technology",
    title: "Technology",
    words: [
      "download",
      "password",
      "software",
      "update",
      "screen",
      "charger",
      "website",
      "battery",
      "wireless",
      "search",
    ],
  },
  {
    id: "weather",
    title: "Weather and nature",
    words: [
      "forecast",
      "temperature",
      "storm",
      "breeze",
      "humid",
      "drought",
      "climate",
      "thunder",
      "freezing",
      "sunshine",
    ],
  },
  {
    id: "home",
    title: "Home and family",
    words: [
      "neighbour",
      "furniture",
      "kitchen",
      "relative",
      "apartment",
      "rent",
      "cousin",
      "garden",
      "roommate",
      "chores",
    ],
  },
];

const questions = (title: string) => [
  `Give a short speech (about one minute) that uses all ten ${title.toLowerCase()} words.`,
  "Which word was the hardest to use, and why?",
  "Use two of the words in a new sentence about your own life.",
];

/** One course with a lesson per theme, in the shape dev-seed.ts saves. Given to every demo team. */
export function vocabularyCourses() {
  return [
    {
      id: "v-everyday",
      name: "Vocabulary: Everyday topics",
      description: `${VOCABULARY_THEMES.length} word lists of 10 words. Read the words, then give a short speech that uses them.`,
      source: "composed" as const,
      userIds: [] as string[],
      teamIds: ["t1", "t2", "t3"],
      lessons: VOCABULARY_THEMES.map((t) => ({
        id: `vocab-${t.id}`,
        title: t.title,
        words: t.words,
        topics: [{ id: `vocab-${t.id}-t1`, title: `Speech: ${t.title} words`, questions: questions(t.title) }],
      })),
    },
  ];
}
