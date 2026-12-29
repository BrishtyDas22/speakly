export interface DiffWord {
  text: string;
  /** True when the word is only on this side: removed from what was said, or new in the better version. */
  changed: boolean;
}

const bare = (word: string) => word.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Marks the words that differ between what was said and the better version (longest common subsequence). */
export function diffWords(said: string, better: string): { said: DiffWord[]; better: DiffWord[] } {
  const a = said.split(/\s+/).filter(Boolean);
  const b = better.split(/\s+/).filter(Boolean);
  const length = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      length[i][j] =
        bare(a[i]) === bare(b[j]) ? length[i + 1][j + 1] + 1 : Math.max(length[i + 1][j], length[i][j + 1]);
    }
  }
  const left = a.map((text) => ({ text, changed: true }));
  const right = b.map((text) => ({ text, changed: true }));
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (bare(a[i]) === bare(b[j])) {
      left[i++].changed = false;
      right[j++].changed = false;
    } else if (length[i + 1][j] >= length[i][j + 1]) i++;
    else j++;
  }
  return { said: left, better: right };
}
