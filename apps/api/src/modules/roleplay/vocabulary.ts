/**
 * Words the learner leans on across the whole session. The assessment service only flags a word repeated inside one
 * answer, so a habit like "usually" (once in every answer) is missed. This counts over all answers of the session.
 * Counting rules, not a model; the word list matches the assessment service's own.
 */
const COMMON = new Set(
  `a about after all also am an and any are as at be because been before being but by can could did do does
doing done for from had has have having he her here him his how i if in into is it its just may me might more most must
my no not now of on one only or other our out over own she should so some such than that the their them then there these
they this those through to too up us was we well were what when where which while who why will with would yes you your
i'm it's we're they're that's don't i've we've i'll we'll can't um uh er erm hmm mm yeah okay ok`.split(/\s+/),
);

const wordsOf = (text: string): string[] => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];

export interface FrequentWord {
  word: string;
  /** Times said over the whole session. */
  count: number;
  /** In how many different answers. */
  answers: number;
}

/**
 * Words said in at least `minAnswers` different answers (default 3), not counting little grammar words or
 * the words most of the questions share (repeating the topic's own words is natural). Most frequent first.
 */
export function frequentWords(transcripts: string[], questions: string[], minAnswers = 3): FrequentWord[] {
  // The subject's own words are in most of the questions; a habit like "usually" is in only one or two of them.
  const inQuestions = new Map<string, number>();
  for (const q of questions) for (const w of new Set(wordsOf(q))) inQuestions.set(w, (inQuestions.get(w) ?? 0) + 1);
  const topic = new Set([...inQuestions].filter(([, n]) => n >= Math.ceil(questions.length / 2)).map(([w]) => w));
  const total = new Map<string, number>();
  const inAnswers = new Map<string, number>();
  for (const text of transcripts) {
    const words = wordsOf(text);
    for (const w of words) total.set(w, (total.get(w) ?? 0) + 1);
    for (const w of new Set(words)) inAnswers.set(w, (inAnswers.get(w) ?? 0) + 1);
  }
  return [...inAnswers.entries()]
    .filter(([w, n]) => n >= minAnswers && w.length > 2 && !COMMON.has(w) && !topic.has(w))
    .map(([word, answers]) => ({ word, count: total.get(word) ?? 0, answers }))
    .sort((a, b) => b.answers - a.answers || b.count - a.count)
    .slice(0, 6);
}

/** One sentence in which a repeated word was said; `start` and `end` are seconds into that answer's recording. */
export interface WordUse {
  position: number;
  sentence: string;
  attemptId?: string;
  start?: number;
  end?: number;
}

export interface RepeatedWord {
  word: string;
  count: number;
  answers: number;
  uses: WordUse[];
  alternatives: { word: string; example: string }[];
}

export interface SpokenAnswer {
  position: number;
  transcript: string;
  attemptId?: string;
  timings?: [string, number, number][];
}

const NOT_WORTH_REPLACING = new Set(
  `one two three four five six seven eight nine ten first second next last thank thanks please hello sorry
sure don didn isn wasn`.split(/\s+/),
);
const MIN_USES = 3;
const FILLER = /^(?:um+|uh+|er+m?|hmm+|ah+)$/;

interface Timed {
  at: number;
  start: number;
  end: number;
}

/** Matches the transcript's words to the timed words in order, skipping the odd word either side does not have. */
function timeWords(words: string[], timings: [string, number, number][]): Timed[] {
  const found: Timed[] = [];
  const plain = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");
  let next = 0;
  words.forEach((word, at) => {
    const w = plain(word);
    if (!w || FILLER.test(w)) return;
    for (let i = next; i < Math.min(next + 5, timings.length); i++) {
      if (plain(timings[i][0]) !== w) continue;
      found.push({ at, start: timings[i][1], end: timings[i][2] });
      next = i + 1;
      return;
    }
  });
  return found;
}

/** Each sentence of an answer, with its place in the recording when the word timings are there. */
export function sentencesOf(a: SpokenAnswer): WordUse[] {
  const words = a.transcript.split(/\s+/).filter(Boolean);
  const timed = timeWords(words, a.timings ?? []);
  const out: WordUse[] = [];
  let first = 0;
  words.forEach((word, i) => {
    if (!/[.?!]$/.test(word) && i !== words.length - 1) return;
    const inside = timed.filter((t) => t.at >= first && t.at <= i);
    out.push({
      position: a.position,
      sentence: words.slice(first, i + 1).join(" "),
      ...(a.attemptId &&
        inside.length > 0 && { attemptId: a.attemptId, start: inside[0].start, end: inside[inside.length - 1].end }),
    });
    first = i + 1;
  });
  return out;
}

/** Words said three times or more over the session, most used first, with every sentence they were said in. */
export function repeatedWords(answers: SpokenAnswer[], questions: string[], limit = 10): RepeatedWord[] {
  const inQuestions = new Map<string, number>();
  for (const q of questions) for (const w of new Set(wordsOf(q))) inQuestions.set(w, (inQuestions.get(w) ?? 0) + 1);
  const topic = new Set([...inQuestions].filter(([, n]) => n >= Math.ceil(questions.length / 2)).map(([w]) => w));
  const sentences = answers.flatMap(sentencesOf);
  const counts = new Map<string, number>();
  for (const a of answers) for (const w of wordsOf(a.transcript)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return [...counts]
    .filter(([w, n]) => n >= MIN_USES && w.length > 1 && !COMMON.has(w) && !NOT_WORTH_REPLACING.has(w) && !topic.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => {
      const uses = sentences.filter((s) => wordsOf(s.sentence).includes(word));
      return { word, count, answers: new Set(uses.map((u) => u.position)).size, uses, alternatives: [] };
    });
}

// after "very" or "really", these are not describing words ("very much", "really the", "really do")
const NOT_DESCRIBING = new Set(
  `a an the much many very really i we you he she it they this that these those my our your not no do does did done
is are was were be been am have has had can could will would should think know like want need um uh and but so`.split(
    /\s+/,
  ),
);

/**
 * "very good", "really big": phrases one stronger word could replace, even when said only once. The suggestion model
 * turns down the ones where nothing fits.
 */
export function weakPhrases(answers: SpokenAnswer[], limit = 6): RepeatedWord[] {
  const found = new Map<string, { count: number; uses: WordUse[] }>();
  for (const sentence of answers.flatMap(sentencesOf))
    for (const match of sentence.sentence.matchAll(/\b(very|really)\s+([a-z]+(?:-[a-z]+)?)\b/gi)) {
      const described = match[2].toLowerCase();
      if (described.length < 2 || NOT_DESCRIBING.has(described)) continue;
      const phrase = `${match[1].toLowerCase()} ${described}`;
      const entry = found.get(phrase) ?? { count: 0, uses: [] };
      entry.count++;
      if (!entry.uses.includes(sentence)) entry.uses.push(sentence);
      found.set(phrase, entry);
    }
  return [...found]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, limit)
    .map(([word, { count, uses }]) => ({
      word,
      count,
      answers: new Set(uses.map((u) => u.position)).size,
      uses,
      alternatives: [],
    }));
}
