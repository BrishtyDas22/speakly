// "Create my course": the learner asks the AI for a course (apps/api/src/modules/courses/ai).
// Only the real API can do this, so with the mock data it says so instead of faking a course.
import { COURSES_API_REAL, request } from "./courses-api";
import type { Course } from "./types";

export type LibraryKind = "article" | "tense";

function needReal(): never {
  throw new Error("The course AI needs the real API. Set NEXT_PUBLIC_COURSES_API=real and run the API.");
}

export const courseAiApi = {
  /** Exactly 10 different words; the new course is assigned to the learner. */
  fromWords: (userId: string, words: string[]) =>
    COURSES_API_REAL ? request<Course>("POST", `/users/${userId}/courses/ai/words`, { words }) : needReal(),
  /** A course of existing video lessons about articles or tenses. */
  fromLibrary: (userId: string, kind: LibraryKind, topic: string) =>
    COURSES_API_REAL ? request<Course>("POST", `/users/${userId}/courses/ai/library`, { kind, topic }) : needReal(),
};
