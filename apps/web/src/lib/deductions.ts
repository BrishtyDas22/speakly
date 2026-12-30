import type { AssessmentResult } from "./roleplay-api";

type Report = NonNullable<AssessmentResult["report"]>;

/** The default weights of the overall score (REPORT_WEIGHTS in the API). */
const WEIGHTS = { Grammar: 0.4, Relevance: 0.4, Politeness: 0.2 };

const list = (items: string[]): string =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const lost = (score: number): string => {
  const points = 100 - Math.round(score);
  return `${points} point${points === 1 ? "" : "s"} lost`;
};

/** The two things that come up most. */
const mostCommon = (items: string[]): string[] => {
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([i]) => i);
};

/**
 * Why each score is below 100: the main reasons found in the report. The score models do not count points mistake by
 * mistake, so no reason is given a number of its own. A skill at 100, or without a score, gets no line.
 */
export function deductions(r: Report): Partial<Record<string, string>> {
  const out: Partial<Record<string, string>> = {};
  const below = (score: number | null | undefined): score is number => score != null && Math.round(score) < 100;

  const grammar = r.grammar.average;
  if (below(grammar)) {
    const real = r.corrections.filter((c) => c.edits?.length !== 0 && !c.lesson?.note);
    const rules = mostCommon(real.flatMap((c) => (c.lesson?.rule ? [c.lesson.rule] : [])));
    // marks also held back for answers that were short or missed the question
    const held = (positions: number[] | undefined, why: string): string =>
      positions?.length
        ? ` Question${positions.length === 1 ? "" : "s"} ${list(positions.map(String))} earned fewer grammar marks: ${why}.`
        : "";
    const extra = held(r.grammar.offTopic, "off the question") + held(r.grammar.short, "too short, under 8 words");
    out.Grammar =
      (real.length
        ? `${lost(grammar)}, mainly for the grammar mistakes below.${rules.length ? ` Work on: ${list(rules.map((x) => x.toLowerCase()))}.` : ""}`
        : extra
          ? `${lost(grammar)}.`
          : `${lost(grammar)}, but there is no clear correction to show.`) + extra;
  }

  const relevance = r.relevance.average;
  if (below(relevance)) {
    const weak = (r.turns ?? []).filter((t) => t.relevance !== null && t.relevance < 60).map((t) => t.position);
    out.Relevance = weak.length
      ? `${lost(relevance)}, mostly because question${weak.length === 1 ? "" : "s"} ${list(weak.map(String))} ${weak.length === 1 ? "was" : "were"} not clearly answered.`
      : `${lost(relevance)}. No single answer stood out: answer the question first, then add your reason.`;
  }

  const politeness = r.politeness.average;
  if (below(politeness)) {
    // "what you said → a softer way", as the assessment service writes it
    const example = [...(r.directCommands ?? []), ...(r.informalWords ?? [])][0];
    const [said, softer] = example?.split(" → ") ?? [];
    out.Politeness = softer
      ? `${lost(politeness)}. “${said}” can sound too direct or casual here; try “${softer}”.`
      : `${lost(politeness)}, because your requests could be softer. Try “Could you…?” or “Would you mind…?”.`;
  }

  const pron = r.pronunciation && r.pronunciation !== "NOT_AVAILABLE" ? r.pronunciation : null;
  if (pron && below(pron.average)) {
    const words = pron.flaggedWords.slice(0, 4).map((w) => `“${w.word}”`);
    out.Pronunciation = words.length
      ? `${lost(pron.average)}. Some sounds were unclear, for example in ${list(words)}.`
      : `${lost(pron.average)}. No single word stood out: speak a little slower and finish each word.`;
  }

  const vocab = r.vocabulary && r.vocabulary !== "NOT_AVAILABLE" ? r.vocabulary : null;
  if (vocab?.varietyPer50 != null && vocab.varietyPer50 < 50) {
    const words = (vocab.words ?? []).slice(0, 3).map((w) => `“${w.word}”`);
    out.Vocabulary = `${lost(Math.min(100, Math.round(vocab.varietyPer50 * 2)))}, because words come back often${words.length ? `, such as ${list(words)}` : ""}.`;
  }

  const counted = (
    [
      ["Grammar", grammar],
      ["Relevance", relevance],
      ["Politeness", politeness],
    ] as const
  ).filter((c): c is readonly [keyof typeof WEIGHTS, number] => c[1] !== null);
  if (below(r.overall) && counted.length) {
    const total = counted.reduce((n, [k]) => n + WEIGHTS[k], 0);
    out.Overall = `${lost(r.overall)}. Made from ${list(counted.map(([k, v]) => `${k.toLowerCase()} ${Math.round(v)} (${Math.round((WEIGHTS[k] / total) * 100)}%)`))}.`;
  }
  return out;
}
