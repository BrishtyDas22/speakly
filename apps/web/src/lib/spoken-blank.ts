/** Lower case without punctuation, so what was heard can be compared with what was meant. */
export const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

/**
 * Did the learner say the missing word of a "___" sentence? Either the word on its own, or in its place:
 * with the word before it and the word after it. The same word elsewhere in the sentence does not count.
 */
export function saidIt(heard: string, sentence: string, answer: string): boolean {
  const said = plain(heard);
  const word = plain(answer);
  if (!word) return false;
  if (said === word) return true;
  const [before = "", after = ""] = sentence.split("___");
  const inPlace = [plain(before).split(" ").at(-1), word, plain(after).split(" ")[0]].filter(Boolean).join(" ");
  return ` ${said} `.includes(` ${inPlace} `);
}

/** What to tell the learner for a recogniser error code. Null for silence, which is not a microphone fault. */
export const micError = (code?: string): string | null =>
  code === "no-speech" || code === "aborted"
    ? null
    : "The microphone could not be used. Allow it in your browser and try again.";
