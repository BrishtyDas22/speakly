/** The same two groups as services/ai/app/core/fluency.py. */
const STRONG = [
  "however",
  "therefore",
  "moreover",
  "furthermore",
  "although",
  "though",
  "because",
  "since",
  "while",
  "whereas",
  "instead",
  "besides",
  "meanwhile",
  "finally",
  "firstly",
  "secondly",
  "also",
  "for example",
  "for instance",
  "in addition",
  "as a result",
  "on the other hand",
  "in fact",
  "after that",
  "first of all",
  "in conclusion",
  "as well as",
  "such as",
];
const BASIC = ["and", "but", "so", "then", "or"];

/** A basic linker used this often gets a suggestion. */
const OFTEN = 2;

const UPGRADES: Record<string, string> = {
  and: "Instead of “and”, try “also” or “in addition”: “In addition, I told my team lead.”",
  but: "Instead of “but”, try “however” or “although”: “Although it was late, we fixed it.”",
  so: "Instead of “so”, try “as a result” or “therefore”: “As a result, we delayed the release.”",
  then: "Instead of “then”, try “after that” or “finally”: “After that, we checked the logs.”",
  or: "Instead of “or”, try “on the other hand”: “On the other hand, we could wait a day.”",
};

// longest first, so "as well as" is one linker
const PATTERN = [...STRONG, ...BASIC]
  .sort((a, b) => b.length - a.length)
  .map((w) => w.replaceAll(" ", "\\s+"))
  .join("|");

const kindOf = (found: string): "basic" | "strong" => (BASIC.includes(found.toLowerCase()) ? "basic" : "strong");

/** An answer cut into plain text and linking words; every odd part is a linking word. */
export const splitLinkers = (answer: string): { text: string; kind: "basic" | "strong" | null }[] =>
  answer.split(new RegExp(`\\b(${PATTERN})\\b`, "i")).map((text, i) => ({ text, kind: i % 2 ? kindOf(text) : null }));

export interface LinkerCount {
  word: string;
  count: number;
}

export interface LinkerReport {
  basic: LinkerCount[];
  strong: LinkerCount[];
  tips: string[];
}

export function linkerReport(answers: string[]): LinkerReport {
  const counts = { basic: new Map<string, number>(), strong: new Map<string, number>() };
  for (const answer of answers)
    for (const part of splitLinkers(answer)) {
      if (!part.kind) continue;
      const word = part.text.toLowerCase().replace(/\s+/g, " ");
      counts[part.kind].set(word, (counts[part.kind].get(word) ?? 0) + 1);
    }
  const sorted = (m: Map<string, number>) =>
    [...m].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
  const basic = sorted(counts.basic);
  const strong = sorted(counts.strong);
  const tips = basic
    .filter((b) => b.count >= OFTEN)
    .slice(0, 3)
    .map((b) => UPGRADES[b.word]);
  if (strong.length === 0) tips.push("Give a reason or an example with “because” or “for example”.");
  return { basic, strong, tips };
}
