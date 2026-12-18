/**
 * Fill-in-the-gaps text. Each gap is written [right|wrong|wrong], with the right answer first,
 * for example "He [plays|play] football." The learner sees the options in a shuffled order.
 */
export type GapPart =
  | { kind: "text"; text: string }
  | { kind: "gap"; index: number; options: string[]; answer: string };

// At least two options, and no option is only spaces.
const OPTION = String.raw`[^[\]|]*[^\s[\]|][^[\]|]*`;
const GAP = new RegExp(String.raw`\[(${OPTION}(?:\|${OPTION})+)\]`, "g");

export function parseGapText(text: string): GapPart[] {
  const parts: GapPart[] = [];
  let last = 0;
  let index = 0;
  for (const m of text.matchAll(GAP)) {
    if (m.index > last) parts.push({ kind: "text", text: text.slice(last, m.index) });
    const options = m[1].split("|").map((o) => o.trim());
    parts.push({ kind: "gap", index: index++, options, answer: options[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

export function gapCount(text: string): number {
  return parseGapText(text).filter((p) => p.kind === "gap").length;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The same options in a fixed but mixed-up order, so the right answer is not always first. */
export function shuffled(options: string[], seed: string): string[] {
  return [...options].sort((a, b) => hash(seed + a) - hash(seed + b) || a.localeCompare(b));
}

/** How many gaps were answered correctly. `answers` maps a gap number to the chosen option. */
export function scoreGaps(parts: GapPart[], answers: Record<number, string>): { correct: number; total: number } {
  const gaps = parts.filter((p) => p.kind === "gap");
  return { correct: gaps.filter((g) => answers[g.index] === g.answer).length, total: gaps.length };
}
