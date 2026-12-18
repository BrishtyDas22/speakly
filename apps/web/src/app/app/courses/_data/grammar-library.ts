import type { Course } from "@/lib/types";
import { GRAMMAR_GAPS } from "./grammar-gaps";

// A library of grammar video courses: 9 modules, one course each, one video per lesson.
// Videos: VOA Learning English, "Everyday Grammar" (public domain, credit to learningenglish.voanews.com shown in each course description).
// Every lesson also gets one speaking topic so the learner can practise what the video taught.
// The same list is in apps/api/src/modules/courses/grammar-library.ts (demo data for the real database): keep them in sync.
export interface GrammarModule {
  id: string;
  title: string;
  lessons: { id: string; title: string; videoId: string }[];
}

export const GRAMMAR_MODULES: GrammarModule[] = [
  {
    id: "tenses",
    title: "Tenses",
    lessons: [
      { id: "tenses-01", title: "Introducing Verb Tenses", videoId: "QzEwJHnoJlU" },
      { id: "tenses-02", title: "‘Every Time’ and the Simple Present", videoId: "03S22a4K18I" },
      { id: "tenses-03", title: "Present Progressive Tense", videoId: "nvPls347QtM" },
      { id: "tenses-04", title: "Yesterday, Ago, Last", videoId: "4XEudQo2d5s" },
      { id: "tenses-05", title: "Simple Past Yes/No Questions", videoId: "qPh9rrRVeKs" },
      { id: "tenses-06", title: "Polite Speech & Past Continuous", videoId: "5-guW-xPLhY" },
      { id: "tenses-07", title: "Used To", videoId: "VsGP538GvcE" },
      { id: "tenses-08", title: "Simple Past vs Present Perfect", videoId: "EYi-RNiaZxw" },
      { id: "tenses-09", title: "For & Since", videoId: "q3B-t5Ikrz8" },
      { id: "tenses-10", title: "Discovery Verbs (Present Perfect)", videoId: "cvgwsqozLEY" },
      { id: "tenses-11", title: "The Present Perfect Continuous Tense", videoId: "Lzdt3FZP2nQ" },
      { id: "tenses-12", title: "The Past Perfect Tense", videoId: "RnD2hGOjnYE" },
      { id: "tenses-13", title: "The Past Perfect Continuous Tense", videoId: "s-hMf0-1N4w" },
      { id: "tenses-14", title: "Will vs. Be Going to", videoId: "BPXroALNDzk" },
      { id: "tenses-15", title: "Common Structures for Future Plans", videoId: "WJoeq-qJ_X4" },
      { id: "tenses-16", title: "Be About To", videoId: "54JqAfH0MJc" },
      { id: "tenses-17", title: "The Simple Future", videoId: "4dcpxo55m_s" },
      { id: "tenses-18", title: "Future Continuous", videoId: "e4PiivDYVjY" },
      { id: "tenses-19", title: "The Future Perfect Tense", videoId: "YA2FDUW-QXI" },
      { id: "tenses-20", title: "The Future Perfect Continuous Tense", videoId: "hCy3jH-bz6A" },
    ],
  },
  {
    id: "articles",
    title: "Articles",
    lessons: [
      { id: "articles-01", title: "Introducing Articles", videoId: "4O0NZd-oDKw" },
      { id: "articles-02", title: "Zero Articles to Make Generalizations", videoId: "TF2AQHBAy6s" },
    ],
  },
  {
    id: "adjectives",
    title: "Adjectives",
    lessons: [
      { id: "adjectives-01", title: "Word Order of Adjectives", videoId: "O8Ob_YsT8_o" },
      { id: "adjectives-02", title: "Describing Pets: Order of Cumulative Adjectives", videoId: "khwZII1qpww" },
      { id: "adjectives-03", title: "Describing Pets: Cumulative and Coordinate Adjectives", videoId: "HEJ1US24lX0" },
      { id: "adjectives-04", title: "Participial Adjectives", videoId: "geECVwwY6gk" },
      { id: "adjectives-05", title: "Taking Adjectives to the Extreme", videoId: "BN4zFoKArCg" },
    ],
  },
  {
    id: "adverbs",
    title: "Adverbs",
    lessons: [
      { id: "adverbs-01", title: "Adverbs", videoId: "RYx5kRGkQHQ" },
      { id: "adverbs-02", title: "Adverbs Part 2: Really", videoId: "2xmkjMmQWkM" },
      { id: "adverbs-03", title: "Frequency Adverbs", videoId: "1ufv53leV5E" },
      { id: "adverbs-04", title: "Relative Adverbs", videoId: "1-OQeB6QVpg" },
    ],
  },
  {
    id: "prepositions",
    title: "Prepositions",
    lessons: [
      { id: "prepositions-01", title: "Put Prepositions in Their Proper Place", videoId: "wkMBT8Tjff8" },
      { id: "prepositions-02", title: "Adjectives & Prepositions", videoId: "sbxNeJLm0eI" },
      { id: "prepositions-03", title: "Verbs and Prepositions: Talk about", videoId: "QIL8tYz-tno" },
      { id: "prepositions-04", title: "Verbs and Prepositions: Ask about", videoId: "SLvkYLgblQ4" },
      { id: "prepositions-05", title: "Prepositional Phrases", videoId: "twZ_imPO4KQ" },
      { id: "prepositions-06", title: "Crime and Prepositions", videoId: "3NNYn9qCuEk" },
    ],
  },
  {
    id: "modal-verbs",
    title: "Modal Verbs",
    lessons: [
      { id: "modal-verbs-01", title: "Modals for Asking Permission", videoId: "rwoc_Mj0vhg" },
      { id: "modal-verbs-02", title: "May, Might, and Must", videoId: "GsYDM1seWHc" },
      { id: "modal-verbs-03", title: "Could Have, Would Have", videoId: "JVrZ82uv4LM" },
      { id: "modal-verbs-04", title: "Modal Verbs: Phone Calls", videoId: "e1XQSVJxVY8" },
    ],
  },
  {
    id: "phrasal-verbs",
    title: "Phrasal Verbs",
    lessons: [
      { id: "phrasal-verbs-01", title: "Phrasal Verbs (endings are important)", videoId: "8yBneoSGEjM" },
      { id: "phrasal-verbs-02", title: "Three-Part Phrasal Verbs", videoId: "VZIxiuES0W4" },
      { id: "phrasal-verbs-03", title: "Phrasal Verbs with ‘Along’", videoId: "HAo4ViiRWSg" },
      { id: "phrasal-verbs-04", title: "Phrasal Verbs with Fall", videoId: "G33IfoEe-No" },
    ],
  },
  {
    id: "conditionals",
    title: "Conditionals",
    lessons: [
      { id: "conditionals-01", title: "First Conditional", videoId: "rdUI0TKV77U" },
      { id: "conditionals-02", title: "Second Conditional: Progressive Form", videoId: "fLTHv877I0s" },
      { id: "conditionals-03", title: "Third Conditional", videoId: "26D55i3Ypzc" },
      { id: "conditionals-04", title: "Mixed Conditional", videoId: "WPDvXP_8wf8" },
      { id: "conditionals-05", title: "Conditionals (Without ‘If’)", videoId: "mVzvgI6UfM0" },
      { id: "conditionals-06", title: "I Wouldn’t… If I Were You", videoId: "DQ0EvkXAgxo" },
    ],
  },
  {
    id: "pronouns",
    title: "Pronouns",
    lessons: [
      { id: "pronouns-01", title: "Pronouns: I and Me", videoId: "cxhHBpBiTyg" },
      { id: "pronouns-02", title: "Pronouns and Gender", videoId: "8Vd5uNiVVpM" },
      { id: "pronouns-03", title: "Possessive Pronouns", videoId: "k3Ld9Kv2Quw" },
      { id: "pronouns-04", title: "Spacecraft, Pronouns, and Grammar", videoId: "oQPr5ASnKxs" },
    ],
  },
];

const questions = (title: string) => [
  `Explain "${title}" in your own words.`,
  "Say two example sentences that use what you learned in this lesson.",
  "Describe a situation from your day where you could use it.",
];

const description = (m: GrammarModule) =>
  `${m.title}: ${m.lessons.length} short video lessons, each with a speaking task. Videos: VOA Learning English (Everyday Grammar), learningenglish.voanews.com.`;

/** One course per module. Given to every demo team, so the demo learner sees them. */
export function grammarCourses(createdAt: string): Course[] {
  return GRAMMAR_MODULES.map((m) => ({
    id: `g-${m.id}`,
    name: `Grammar: ${m.title}`,
    description: description(m),
    createdAt,
    builtWith: "composed",
    assignedUserIds: [],
    assignedTeamIds: ["t1", "t2", "t3"],
    lessons: m.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      gapExercise: GRAMMAR_GAPS[l.id],
      video: { youtubeId: l.videoId, title: l.title },
      topics: [{ id: `${l.id}-t1`, title: `Practise: ${l.title}`, questions: questions(l.title) }],
    })),
  }));
}
