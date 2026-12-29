/**
 * IPA sounds written with ordinary letters: "k ɐ n t ɪ n j u" -> "kuhn-tin-yoo".
 * Same rules as services/ai/app/core/pronunciation_words.py; used for reports saved without it.
 */
const CONSONANTS: Record<string, string> = {
  p: "p", b: "b", t: "t", d: "d", k: "k", ɡ: "g", f: "f", v: "v", θ: "th", ð: "th", s: "s", z: "z",
  ʃ: "sh", ʒ: "zh", h: "h", tʃ: "ch", dʒ: "j", m: "m", n: "n", ŋ: "ng", l: "l", ɹ: "r", w: "w",
  j: "y", ɾ: "t", ʔ: "t", n̩: "n",
}; // prettier-ignore
const VOWELS: Record<string, string> = {
  i: "ee", ɪ: "i", ɛ: "e", æ: "a", ɑ: "ah", ɔ: "aw", ʌ: "u", ɐ: "uh", ə: "uh", ʊ: "oo", u: "oo",
  eɪ: "ay", aɪ: "eye", ɔɪ: "oy", aʊ: "ow", oʊ: "oh", o: "oh", a: "ah", e: "e", ɚ: "er", ɜ: "ur",
  ɑɹ: "ar", ɔɹ: "or", oɹ: "or", ɛɹ: "air", ɪɹ: "eer", ʊɹ: "oor", aɪɚ: "eye-er", aɪə: "eye-uh",
  iə: "ee-uh",
}; // prettier-ignore

export function easySpelling(ipa: string): string {
  const phones = ipa.split(" ").filter(Boolean);
  const vowels = phones.flatMap((p, i) => (p in CONSONANTS ? [] : [i]));
  // One part per vowel sound. One consonant starts the next part; of two or more, the first stays behind.
  const cuts = [0];
  for (let i = 1; i < vowels.length; i++) {
    const previous = vowels[i - 1]!;
    cuts.push(previous + 1 + (vowels[i]! - previous > 2 ? 1 : 0));
  }
  cuts.push(phones.length);
  return cuts
    .slice(1)
    .map((end, i) =>
      phones
        .slice(cuts[i], end)
        .map((p) => CONSONANTS[p] ?? VOWELS[p] ?? p)
        .join(""),
    )
    .filter(Boolean)
    .join("-");
}
