/** The most words a lesson's word practice can have. The API checks the same limit. */
export const MAX_WORDS = 20;

/** Words typed one per line or separated by commas: trimmed, no empty ones, each word kept once (ignoring capitals). All words are returned, the caller applies MAX_WORDS. */
export function parseWords(input: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of input.split(/[\n,]/)) {
    const word = raw.trim();
    if (word && !seen.has(word.toLowerCase())) {
      seen.add(word.toLowerCase());
      words.push(word);
    }
  }
  return words;
}
