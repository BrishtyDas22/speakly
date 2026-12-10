import { CRITERIA_LABELS, ieltsToCefr, ieltsToToefl, roundBand } from "../level";
import type {
  CefrDetail,
  FeedbackPoint,
  Fixes,
  FluencyStats,
  GrammarFix,
  IeltsCriteria,
  PronFix,
  Report,
  Token,
  ToeflDetail,
  VocabFix,
} from "../types";
import type { Rng } from "./generate";

/*
 * Mock versions of what the AI service will return: concrete fixes taken
 * from the transcript, TOEFL/CEFR breakdowns and a point-by-point feedback.
 * The real backend replaces all of this; the shapes stay the same.
 */

/** Which sound went wrong in each mispronounced word (typical Bangla-speaker patterns). */
const SOUND_NOTES: Record<string, { sound: string; heard: string; tip: string }> = {
  think: {
    sound: "/θ/",
    heard: "/t/",
    tip: "Put your tongue between your teeth and blow air out — no voice. Not “tink”.",
  },
  weather: {
    sound: "/ð/",
    heard: "/d/",
    tip: "Tongue tip between the teeth and use your voice: WE-thuh, not “wea-der”.",
  },
  very: {
    sound: "/v/",
    heard: "/bʱ/",
    tip: "Touch your top teeth to your lower lip and buzz. Don't close both lips (“bh”).",
  },
  visiting: {
    sound: "/v/",
    heard: "/bʱ/",
    tip: "Start with top teeth on the lower lip: VIZ-it-ing, not “bhi-zi-ting”.",
  },
  navigation: { sound: "/ʃ/", heard: "/s/", tip: "The ending -tion is “shun” /ʃən/, not “sun”." },
  suitcase: { sound: "/s/", heard: "/ʃ/", tip: "End with a plain /s/: SOOT-kays, not “kesh”." },
  dessert: {
    sound: "/z/",
    heard: "/s/",
    tip: "Use a buzzing /z/ and stress the end: di-ZURT. “Desert” is a different word.",
  },
  confused: { sound: "/zd/", heard: "/sed/", tip: "The -ed ending is just /d/ here: kun-FYOOZD (two syllables)." },
  organised: { sound: "/aɪzd/", heard: "/iːzed/", tip: "End rhymes with “eyes” + d: OR-guh-nyzd." },
  famous: { sound: "/eɪ/", heard: "/a/", tip: "Use the “ay” sound and a weak second vowel: FAY-mus." },
  peaceful: { sound: "/fəl/", heard: "/fuːl/", tip: "The -ful ending is short and weak: PEES-fl." },
  comfortable: { sound: "3 syllables", heard: "4 syllables", tip: "Drop the middle “or”: KUMF-tuh-bl." },
  commuting: { sound: "/juː/", heard: "/uː/", tip: "Add the “y” glide: kuh-MYOO-ting." },
  extremely: { sound: "/iː/", heard: "/e/", tip: "Hold the long /iː/ in the stressed syllable: ik-STREEM-lee." },
  feeling: { sound: "/iː/", heard: "/ɪ/", tip: "Make the vowel long: FEE-ling." },
  teamwork: { sound: "/iː/", heard: "/ɪ/", tip: "Long /iː/: TEEM-wurk, not “tim”." },
  focus: { sound: "/əʊ/", heard: "/o/", tip: "Glide the vowel: FOH-kus." },
  local: { sound: "/əʊ/", heard: "/o/", tip: "Glide the vowel: LOH-kl." },
  aroma: { sound: "/əʊ/", heard: "/o/", tip: "Stress the middle and glide: uh-ROH-muh." },
  junk: { sound: "/ʌ/", heard: "/a/", tip: "Short, relaxed /ʌ/ as in “cup”." },
  problem: { sound: "/ɒ/", heard: "/o/", tip: "Short, open /ɒ/ as in “hot”: PROB-lum." },
  water: { sound: "/ɔː/", heard: "/a/", tip: "Round your lips for a long /ɔː/: WAW-tuh." },
  café: { sound: "/æ/", heard: "/a/", tip: "Open your mouth wider for /æ/ as in “cat”: KAF-ay." },
  atmosphere: { sound: "/ɪə/", heard: "/ɪa/", tip: "End softly with “fee-uh”: AT-mus-fee-uh." },
  rarely: { sound: "/eə/", heard: "/e/", tip: "Glide the vowel: RAIR-lee." },
  reliable: { sound: "/aɪ/", heard: "/iː/", tip: "Use the “eye” sound: ri-LYE-uh-bl." },
  pronunciation: { sound: "/ʌ/", heard: "/aʊ/", tip: "It's pro-NUN-ciation — there is no “noun” inside." },
  technology: { sound: "stress", heard: "1st syllable", tip: "Stress the second syllable: tek-NOL-uh-jee." },
  ending: { sound: "/ŋ/", heard: "/ŋɡ/", tip: "Finish on /ŋ/ with no hard “g” after it." },
};

/** Why each grammar correction is needed, keyed by the corrected phrase. */
const GRAMMAR_WHY: Record<string, string> = {
  "It has many green hills": "“It” is singular, so the verb needs -s: has.",
  "I have lived there since my childhood": "With “since” or “for”, use present perfect (have lived), not “am living”.",
  "It helps me stay organised": "Singular subject → “helps”. After “help me”, drop “to”.",
  "It helps me relax": "Singular subject → “helps”. After “help me”, drop “to”.",
  "Now I can watch lectures online": "After “can”, use the base verb: watch.",
  "We went there last winter": "“Last winter” is finished time, so use past simple: went.",
  "It was the happiest week": "Don't use “most” with an -est word. Pick one.",
  "There are too many distractions at home": "“Distractions” is plural, so use “there are”.",
  "My doctor suggested that I sleep more": "“Suggest” isn't followed by “me to”. Say “suggested that I…”.",
  "If I don't sleep well, I can't concentrate on anything": "English avoids double negatives: “can't … anything”.",
  "people spend hours scrolling": "“People” is plural, so no -s: spend.",
  "It is very useful for sharing photos": "After a preposition like “for”, use the -ing form.",
  "saves a lot of time": "“It” is singular, so the verb needs -s: saves.",
  "I have worked at a startup for two years": "You work “at” a company; put the time last with “for”.",
  "cooks it every Eid": "“My mother” is singular, so the verb needs -s: cooks.",
  "Last week I watched a great one": "“Last week” is finished time, so use past simple: watched.",
  "It helps me relax after a long day": "Singular subject → “helps”. After “help me”, drop “to”.",
  "My friends and I play": "Say “my friends and I” as the subject; plural subject → play.",
  "She always gives me good advice": "“She” takes a verb with -s: gives.",
  "Sometimes I go to the park": "For habits with “sometimes”, use present simple.",
  "Rainy days make me feel calm": "“Rainy days” is plural, so no -s: make.",
  "I read one book every month": "Use present simple for a habit, and drop “in”.",
  "I have been practising for two months": "For an action that is still going on, use “have been + -ing” with “for”.",
  "I am interested in": "“Interested” is how you feel; “interesting” describes the thing.",
  "Everyone should use less plastic": "“Every” needs a singular noun. Use “everyone”.",
  "go to the fair": "“We” is plural, so no -s: go.",
  "we finished it on time": "The story is in the past, so use past simple: finished.",
  "it made me feel lonely sometimes": "Keep the same past tense as the rest of your story.",
  "I am very interested in this role": "“Interested” goes with “in”; “very much” isn't needed.",
  "Could I see the menu, please?": "“Could I…?” is the polite way to ask; “menu card” isn't natural English.",
  "I'll have the chicken curry with rice": "“I'll have…” is the natural way to order food.",
  "A window seat would be better for me": "Add the article “a”; “would be” sounds more polite.",
  "Here's my passport — the booking is on my phone": "Things are “on” a phone, not “in” it.",
};

/** Basic words that are worth upgrading, with stronger options. */
const VOCAB_UPGRADES: Record<string, string[]> = {
  very: ["really", "extremely", "or a stronger adjective (very good → excellent)"],
  good: ["great", "excellent", "valuable"],
  nice: ["pleasant", "lovely", "charming"],
  big: ["huge", "major", "significant"],
  many: ["plenty of", "a large number of", "countless"],
  really: ["truly", "genuinely"],
  happy: ["delighted", "cheerful", "glad"],
  like: ["enjoy", "love", "am fond of"],
  bad: ["poor", "unpleasant", "harmful"],
  things: ["a more specific noun"],
  friendly: ["welcoming", "warm-hearted"],
};

const LINKERS = [
  "because",
  "which",
  "so",
  "but",
  "and",
  "when",
  "while",
  "although",
  "however",
  "since",
  "for example",
  "also",
  "then",
  "if",
];

const plainText = (tokens: Token[]) => tokens.map((t) => t.text).join("");

export function buildFixes(tokens: Token[], rng: Rng, fluencyBand: number): Fixes {
  const seen = new Set<string>();
  const pronunciation: PronFix[] = [];
  const grammar: GrammarFix[] = [];
  for (const t of tokens) {
    if (t.kind === "pron") {
      const key = t.text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const note = SOUND_NOTES[key] ?? {
        sound: "stress",
        heard: "—",
        tip: "Listen to the model and copy the stressed syllable.",
      };
      pronunciation.push({ word: t.text, ipa: t.ipa ?? "", said: t.said ?? t.text, ...note });
    } else if (t.kind === "grammar") {
      const correct = t.correction ?? "";
      if (grammar.some((g) => g.said === t.text)) continue;
      grammar.push({ said: t.text, correct, why: GRAMMAR_WHY[correct] ?? "Check the verb form and word order." });
    }
  }
  // Sounds such as /θ/ and /v/ matter most for Bangla speakers, so list them first
  const priority = ["/θ/", "/ð/", "/v/", "/ʃ/", "/z/"];
  pronunciation.sort((a, b) => (priority.indexOf(a.sound) + 1 || 99) - (priority.indexOf(b.sound) + 1 || 99));

  const text = plainText(tokens).toLowerCase();
  const words = text.match(/[a-z']+/g) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) if (VOCAB_UPGRADES[w]) counts.set(w, (counts.get(w) ?? 0) + 1);
  const vocabulary: VocabFix[] = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count, better: VOCAB_UPGRADES[word] }));

  const linkers = LINKERS.filter((l) => new RegExp(`\\b${l}\\b`).test(text));
  const fluency: FluencyStats = {
    wpm: Math.round(70 + (fluencyBand - 4) * 16 + (rng() - 0.5) * 10),
    longPauses: Math.max(0, Math.round((8 - fluencyBand) * 1.6 + (rng() - 0.5) * 2)),
    fillers: Math.max(0, Math.round((8.5 - fluencyBand) * 1.8 + (rng() - 0.5) * 2)),
    linkers,
  };
  return { pronunciation, grammar, vocabulary, fluency };
}

export function buildToefl(c: IeltsCriteria, rng: Rng): ToeflDetail {
  const j = () => (rng() - 0.5) * 0.6;
  return {
    delivery: ieltsToToefl(roundBand((c.fluency + c.pronunciation) / 2 + j())),
    languageUse: ieltsToToefl(roundBand((c.lexical + c.grammar) / 2 + j())),
    topicDevelopment: ieltsToToefl(roundBand(c.fluency + j())),
  };
}

export function buildCefr(c: IeltsCriteria, rng: Rng): CefrDetail {
  const j = () => (rng() - 0.5) * 0.8;
  return {
    range: ieltsToCefr(roundBand((c.lexical + c.grammar) / 2)),
    accuracy: ieltsToCefr(c.grammar),
    fluency: ieltsToCefr(c.fluency),
    coherence: ieltsToCefr(roundBand(c.fluency + j())),
    phonology: ieltsToCefr(c.pronunciation),
  };
}

const quote = (s: string) => `“${s.trim()}”`;

export function buildFeedback(
  r: Pick<Report, "ielts" | "level" | "toefl" | "criteria" | "questions">,
  fixes: Fixes,
  tokens: Token[],
): FeedbackPoint[] {
  const c = r.criteria!;
  const answered = r.questions.filter((q) => q.answered).length;
  const total = r.questions.length;
  const entries = (Object.keys(c) as (keyof IeltsCriteria)[]).map((k) => [k, c[k]] as const);
  const best = [...entries].sort((a, b) => b[1] - a[1])[0];
  const worst = [...entries].sort((a, b) => a[1] - b[1])[0];
  const points: FeedbackPoint[] = [];

  points.push({
    title: "Overall",
    tone: "good",
    text:
      `Your estimated level is ${r.level} (IELTS ${r.ielts!.toFixed(1)}, TOEFL ${r.toefl!.toFixed(1)}). ` +
      `You covered ${answered} of ${total} questions in one go and stayed on the topic. ` +
      `Your quickest gains will come from ${CRITERIA_LABELS[worst[0]].toLowerCase()}.`,
  });

  const f = fixes.fluency;
  points.push({
    title: "Fluency & coherence",
    tone: c.fluency >= 6.5 ? "good" : "work",
    text:
      `You spoke at about ${f.wpm} words a minute, with ${f.longPauses} long pause${f.longPauses === 1 ? "" : "s"} and ${f.fillers} filler${f.fillers === 1 ? "" : "s"} (um, uh). ` +
      (f.linkers.length
        ? `You linked ideas with ${f.linkers.slice(0, 3).map(quote).join(", ")}; add a few more like “however” or “for example” to connect your answers.`
        : `Try linking ideas with “because”, “however” and “for example” instead of starting new sentences each time.`),
  });

  if (fixes.grammar.length) {
    const g = fixes.grammar[0];
    points.push({
      title: "Grammar",
      tone: "work",
      text:
        `You made ${fixes.grammar.length} grammar mistake${fixes.grammar.length === 1 ? "" : "s"}. For example, you said ${quote(g.said)} — the correct form is ${quote(g.correct)}. ` +
        `${g.why} Fix this pattern first because it comes up again and again in speaking.`,
    });
  }

  if (fixes.pronunciation.length) {
    const p = fixes.pronunciation.slice(0, 2);
    points.push({
      title: "Pronunciation",
      tone: c.pronunciation >= 6.5 ? "good" : "work",
      text:
        `Most of your words were clear. The sounds to work on are ${p.map((x) => `${x.sound} in ${quote(x.word)}`).join(" and ")} — ` +
        `${quote(p[0].word)} sounded like ${quote(p[0].said)}. Tap the speaker icons above, listen and repeat each word five times.`,
    });
  }

  const longWords = Array.from(
    new Set((plainText(tokens).match(/[A-Za-z]{8,}/g) ?? []).map((w) => w.toLowerCase())),
  ).slice(0, 2);
  const v = fixes.vocabulary[0];
  points.push({
    title: "Vocabulary",
    tone: c.lexical >= 6.5 ? "good" : "work",
    text:
      (longWords.length
        ? `Good word choices such as ${longWords.map(quote).join(" and ")} helped your score. `
        : "You used clear, everyday words. ") +
      (v
        ? `You used ${quote(v.word)} ${v.count > 1 ? `${v.count} times` : "where a stronger word would fit"} — try ${v.better.slice(0, 2).map(quote).join(" or ")} to show more range.`
        : `Add one or two less common words or phrases to each answer to show more range.`),
  });

  points.push({
    title: "Your strongest area",
    tone: "good",
    text:
      `${CRITERIA_LABELS[best[0]]} was your best score (${best[1].toFixed(1)}). ` +
      `Keep this up while you work on ${CRITERIA_LABELS[worst[0]].toLowerCase()} (${worst[1].toFixed(1)}).`,
  });

  return points;
}
