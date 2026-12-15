import { Injectable } from "@nestjs/common";
import { wordCount } from "../flow";
import { roleplayConfig } from "../roleplay.config";
import { AssessmentClient, type AssessmentInput, type AssessmentOutput } from "./assessment.types";

/** Stable number in [0, 1) from a text, so the same answer always gets the same fake score. */
function unit(text: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * FAKE scores, so the whole flow (queue, report, UI) can be tried without the real model.
 * It is the default (ASSESSMENT_MODE=mock). Do not use it for real learners.
 */
@Injectable()
export class MockAssessmentClient extends AssessmentClient {
  readonly needsAudio = false;

  async assess(input: AssessmentInput): Promise<AssessmentOutput> {
    await new Promise((r) => setTimeout(r, roleplayConfig().mockAssessmentDelayMs));
    const text = input.browserTranscript.trim();
    const words = wordCount(text);

    const grammar = Math.round(62 + unit(text, 1) * 33);
    const relevance = Math.round(words < 6 ? 35 + unit(text, 2) * 20 : 66 + unit(text, 3) * 30);
    const hasRequest = /\b(could you|can you|would you|please|i would like|i'd like)\b/i.test(text);

    return {
      transcribe: { text, mock: true },
      turn: {
        mock: true,
        grammar: {
          score: grammar,
          // The real model returns every sentence with its correction; the mock returns them unchanged.
          sentences: text
            .split(/(?<=[.!?])\s+/)
            .filter(Boolean)
            .map((s) => ({ said: s, corrected: s, edits: [] })),
        },
        relevance: { score: relevance, label: relevance >= 60 ? "on_topic" : relevance >= 30 ? "partly" : "off_topic" },
        wording: {
          has_request: hasRequest,
          request_average: hasRequest ? Math.round(60 + unit(text, 4) * 35) : null,
          direct_commands: [],
          informal_words: /\b(gonna|wanna|yeah|kinda)\b/i.test(text) ? ["informal wording"] : [],
        },
        fluency_hints: words < 20 ? ["Try to speak in longer sentences."] : [],
        seconds_audio: input.seconds,
      },
    };
  }
}
