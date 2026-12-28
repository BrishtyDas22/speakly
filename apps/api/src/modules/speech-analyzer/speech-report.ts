import type { PartResult } from "./speech-assessment.client";

export interface ScoredPart {
  seconds: number;
  /** Missing when nothing could be heard in this part. */
  result: PartResult | null;
}

const unique = <T>(items: T[]) => [...new Set(items)];

/** Average weighted by the words said, so a short last part does not count as much as a full one. */
function weighted(pairs: [number | null | undefined, number][]): number | null {
  const known = pairs.filter((p): p is [number, number] => typeof p[0] === "number" && p[1] > 0);
  const total = known.reduce((n, [, weight]) => n + weight, 0);
  return total ? Math.round(known.reduce((n, [score, weight]) => n + score * weight, 0) / total) : null;
}

/**
 * The Speech Analyzer report of one recording. Its own rules: grammar and relevance count equally in the overall
 * score, and politeness is not judged because nobody is being addressed. Field names are those the web app reads.
 */
export function speechReport(parts: ScoredPart[], now = new Date()) {
  const heard = parts.flatMap((p) =>
    p.result ? [{ ...p.result, seconds: p.seconds, words: p.result.transcript.split(/\s+/).length }] : [],
  );
  const grammar = weighted(heard.map((p) => [p.grammar?.score, p.words]));
  const relevance = weighted(heard.map((p) => [p.relevance?.score, p.words]));
  const scores = [grammar, relevance].filter((s): s is number => s !== null);
  const words = heard.reduce((n, p) => n + p.words, 0);
  const seconds = heard.reduce((n, p) => n + p.seconds, 0);

  const spoken = heard.map((p) => p.speech).filter((s) => !!s);
  const pronunciation = weighted(heard.map((p) => [p.speech?.level === "ok" ? p.speech.score : null, p.words]));
  const voices = spoken.map((s) => s.voice?.label).filter((l): l is string => !!l);
  const voice = unique(voices).sort((a, b) => count(voices, b) - count(voices, a))[0];
  const hints = unique(
    heard.flatMap((p) => [
      ...(p.fluencyHints?.repeats ?? []).map((r) => `You said "${r.phrase}" ${r.times} times in a row.`),
      ...(p.fluencyHints?.long_stretches ?? []).map(
        (l) => `A stretch of ${l.words} words had no pause or linking word.`,
      ),
    ]),
  );

  return {
    overall: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    grammar: { average: grammar },
    relevance: { average: relevance },
    politeness: { average: null },
    fluency: { paceWpm: seconds ? Math.round((words / seconds) * 60) : null, hints: hints.length, hintList: hints },
    pronunciation:
      pronunciation === null
        ? ("NOT_AVAILABLE" as const)
        : {
            average: pronunciation,
            weakWords: unique(spoken.flatMap((s) => s.weak_words ?? [])).slice(0, 8),
            flaggedWords: [
              ...new Map(
                spoken.flatMap((s) => s.flagged ?? []).map((f) => [f.word, { word: f.word, ipa: f.ipa ?? null }]),
              ).values(),
            ].slice(0, 8),
          },
    tone: voice ? { label: voice, energeticShare: null } : ("NOT_AVAILABLE" as const),
    corrections: heard.flatMap((p, i) =>
      (p.grammar?.sentences ?? [])
        .filter((s) => s.said && s.corrected && s.said.trim() !== s.corrected.trim())
        .map((s) => ({ position: i + 1, said: s.said, corrected: s.corrected })),
    ),
    failedTurns: [] as { position: number; reason: string }[],
    notAssessedTurns: parts.flatMap((p, i) => (p.result ? [] : [{ position: i + 1, reason: "Nothing was heard." }])),
    mock: heard.some((p) => p.mock === true),
    generatedAt: now.toISOString(),
  };
}

const count = (items: string[], item: string) => items.filter((i) => i === item).length;

export type SpeechReport = ReturnType<typeof speechReport>;
