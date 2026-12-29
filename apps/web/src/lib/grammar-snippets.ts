import type { GrammarEdit } from "./roleplay-api";

/** A run of words; `marked` ones are what changed. */
export interface Part {
  text: string;
  marked: boolean;
}

export interface Snippet {
  key: string;
  said: Part[];
  correct: Part[];
}

/** Words shown on each side of a change. */
const AROUND = 2;

const lengthOf = (e: GrammarEdit): number => (e.kind === "add" ? 0 : e.said.split(" ").length);

/**
 * The words around each mistake, before and after. Changes close enough to share words are shown together:
 * one alone can read as wrong ("did not slept" is only right once "did" has also become "have").
 */
export function grammarSnippets(words: string[], edits: GrammarEdit[]): Snippet[] {
  const groups: GrammarEdit[][] = [];
  for (const edit of [...edits].sort((a, b) => a.at - b.at)) {
    const last = groups.at(-1)?.at(-1);
    if (last && edit.at - (last.at + lengthOf(last)) <= AROUND * 2) groups.at(-1)!.push(edit);
    else groups.push([edit]);
  }
  return groups.map((group) => {
    const end = group[group.length - 1].at + lengthOf(group[group.length - 1]);
    const from = Math.max(0, group[0].at - AROUND);
    const to = Math.min(words.length, end + AROUND);
    const said: Part[] = [];
    const correct: Part[] = [];
    const push = (line: Part[], text: string, marked: boolean) => {
      const last = line.at(-1);
      if (last && last.marked === marked) last.text += ` ${text}`;
      else line.push({ text, marked });
    };
    for (let i = from; i <= to; i++) {
      const here = group.filter((e) => e.at === i);
      for (const added of here.filter((e) => e.kind === "add")) push(correct, added.fixed, true);
      if (i === to) break;
      const change = here.find((e) => e.kind !== "add");
      if (!change) {
        push(said, words[i], false);
        push(correct, words[i], false);
        continue;
      }
      push(said, words.slice(i, i + lengthOf(change)).join(" "), true);
      if (change.kind === "change") push(correct, change.fixed, true);
      i += lengthOf(change) - 1;
    }
    return { key: group.map((e) => `${e.at}-${e.said}-${e.fixed}`).join("|"), said, correct };
  });
}
