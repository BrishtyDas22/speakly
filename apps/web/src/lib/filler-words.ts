import type { Sentence } from "./sentence-clips";
/** The same words the API counts (delivery.ts). "like" and "you know" are left out: they are often real words. */
const FILLER = /\b(?:um+|uh+m*|er+m?|hmm+|mm+|ah+)\b/gi;

/** "Ummm" and "um" are the same filler. */
const nameOf = (match: string): string => {
  const word = match.toLowerCase().replace(/(.)\1+/g, "$1");
  return word === "hm" ? "hmm" : word;
};

export interface FillerAnswer {
  position: number;
  question: string;
  answer: string;
  sentences?: Sentence[];
}

export interface FillerReport {
  total: number;
  /** Heard in the audio but not written in the transcript. */
  unlisted: number;
  per100Words: number | null;
  words: { word: string; count: number }[];
  answers: (FillerAnswer & { count: number })[];
  tips: string[];
}

/** An answer cut into plain text and fillers; every odd part is a filler. */
export function splitFillers(answer: string): string[] {
  return answer.split(new RegExp(`(${FILLER.source})`, "i"));
}

export function fillerReport(turns: FillerAnswer[], heard = 0): FillerReport {
  const counts = new Map<string, number>();
  let words = 0;
  let opening = 0;
  const answers = turns
    .filter((t) => t.answer.trim())
    .map((t) => {
      words += t.answer.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
      const found = [...t.answer.matchAll(FILLER)];
      for (const m of found) {
        counts.set(nameOf(m[0]), (counts.get(nameOf(m[0])) ?? 0) + 1);
        if (/(^|[.?!])\s*$/.test(t.answer.slice(0, m.index))) opening++;
      }
      return { ...t, count: found.length };
    });
  const listed = [...counts].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
  const written = listed.reduce((n, w) => n + w.count, 0);
  const total = Math.max(written, heard);
  const most = [...answers].sort((a, b) => b.count - a.count)[0];

  const tips: string[] = [];
  if (written > 0) {
    tips.push(
      opening * 2 >= written
        ? `${opening} of ${written} came at the start of a sentence. Take one quiet breath and decide your first few words before you speak.`
        : `${written - opening} of ${written} came in the middle of a sentence. When you are looking for a word, stay silent for a moment. A short pause sounds more confident than “${listed[0].word}”.`,
    );
    tips.push(`Speak in shorter sentences: one idea, stop, then the next.`);
    if (most && most.count > 1)
      tips.push(`Practise question ${most.position} again (${most.count} fillers) and aim to halve that.`);
  }

  return {
    total,
    unlisted: total - written,
    per100Words: words > 0 ? Math.round((total / words) * 1000) / 10 : null,
    words: listed,
    answers: answers.filter((a) => a.count > 0),
    tips,
  };
}

/** Words that any sentence has; sharing them does not show two texts are about the same thing. */
const COMMON = new Set(
  `about after also been because before being could does from have here into just like more much only over really some
than that their them then there these they thing things think this time very want well were what when where which will
with would your yes um uh`.split(/\s+/),
);

const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(new RegExp(FILLER.source, "gi"), " ")
    .match(/[a-z']+/g) ?? [];

/** Content words, without a plural "s", so "deadlines" matches "deadline". */
const contentOf = (text: string): Set<string> =>
  new Set(
    wordsOf(text)
      .filter((w) => w.length > 3 && !COMMON.has(w))
      .map((w) => w.replace(/s$/, "")),
  );

/**
 * Why a practice try cannot be compared with the first answer: it is much shorter, or about something else. A few
 * words with no "um" in them are not an answer said again without fillers. Null when the try counts.
 */
export function retryProblem(tried: string, answer: string, question: string): string | null {
  const said = wordsOf(tried).length;
  const before = wordsOf(answer).length;
  const needed = Math.ceil(before / 2);
  if (said < needed)
    return `That was too short to compare: ${said} word${said === 1 ? "" : "s"}, and your first answer had ${before}. Say your whole answer again.`;
  const known = contentOf(`${question} ${answer}`);
  const shared = [...contentOf(tried)].filter((w) => known.has(w)).length;
  if (shared < Math.min(3, known.size)) return "That sounds like a different topic. Answer the same question again.";
  return null;
}
