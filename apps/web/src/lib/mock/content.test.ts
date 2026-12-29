import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SPEECH_TOPICS } from "./content";

const QUESTIONS_PER_TOPIC = 3;

describe("SPEECH_TOPICS", () => {
  it("has topics", () => {
    expect(SPEECH_TOPICS.length).toBeGreaterThan(0);
  });

  it("gives every topic 10 questions", () => {
    for (const topic of SPEECH_TOPICS) {
      expect(topic.questions, topic.id).toHaveLength(QUESTIONS_PER_TOPIC);
    }
  });

  it("has no duplicate question inside a topic", () => {
    for (const topic of SPEECH_TOPICS) {
      expect(new Set(topic.questions).size, topic.id).toBe(QUESTIONS_PER_TOPIC);
    }
  });

  it("has no duplicate question across topics", () => {
    const all = SPEECH_TOPICS.flatMap((t) => t.questions);
    expect(all).toHaveLength(SPEECH_TOPICS.length * QUESTIONS_PER_TOPIC);
    expect(new Set(all).size).toBe(all.length);
  });

  it("keeps every question non-empty and ending in a question mark", () => {
    for (const topic of SPEECH_TOPICS) {
      for (const question of topic.questions) {
        expect(question.trim().length, `${topic.id}: ${question}`).toBeGreaterThan(0);
        expect(/[.?]$/.test(question), `${topic.id}: ${question}`).toBe(true);
      }
    }
  });

  it("has no yes/no questions", () => {
    // A yes/no question can be answered with a single "yes" or "no". Questions that
    // offer an "A or B" choice or ask for a reason are still open-ended.
    const closed = /^(do|does|did|is|are|was|were|can|could|should|would|will|have|has|had|may|might|must|am)\b.*\?$/i;
    const openEnded = /\b(or|why|how|what|which|who|when|where|think|feel|prefer|help|change|explain|describe|tell)\b/i;
    for (const topic of SPEECH_TOPICS) {
      for (const question of topic.questions) {
        const isClosed = closed.test(question) && !openEnded.test(question);
        expect(isClosed, `${topic.id}: ${question}`).toBe(false);
      }
    }
  });

  it("keeps topic ids, titles, descriptions and images unique", () => {
    expect(new Set(SPEECH_TOPICS.map((t) => t.id)).size).toBe(SPEECH_TOPICS.length);
    expect(new Set(SPEECH_TOPICS.map((t) => t.topic)).size).toBe(SPEECH_TOPICS.length);
    expect(new Set(SPEECH_TOPICS.map((t) => t.description)).size).toBe(SPEECH_TOPICS.length);
    expect(new Set(SPEECH_TOPICS.map((t) => t.image)).size).toBe(SPEECH_TOPICS.length);
  });
});

describe("speech topic seed of the api", () => {
  it("has the same topics and questions as the web", () => {
    const file = join(__dirname, "../../../../api/prisma/seed-data/speech-topics.json");
    const seed = JSON.parse(readFileSync(file, "utf-8")) as { id: string; questions: string[] }[];

    expect(seed.map(({ id, questions }) => ({ id, questions }))).toEqual(
      SPEECH_TOPICS.map(({ id, questions }) => ({ id, questions })),
    );
  });
});
