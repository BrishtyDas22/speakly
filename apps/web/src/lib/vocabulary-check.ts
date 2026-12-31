// The Speech Analyzer vocabulary check: the shape of the AI service's answer and small helpers for the report.
import { plain } from "./spoken-blank";

export interface VocabularyItem {
  /** Where the words are in the whole text. */
  offset: number;
  length: number;
  said: string;
  better: string;
  why: string;
  sentence: string;
  /** Where the sentence starts in the text. */
  sentenceStart: number;
}

export interface VocabularyCheck {
  /** What was said (without "um" and "uh"). */
  text: string;
  wordCount: number;
  /** False when no AI model answered: only the repeated words were checked. */
  aiChecked: boolean;
  repeated: { word: string; count: number; better: string[] }[];
  items: VocabularyItem[];
}

/** The item's sentence with the better words in place of what was said. */
export function betterSentence(item: VocabularyItem): string {
  const at = item.offset - item.sentenceStart;
  return item.sentence.slice(0, at) + item.better + item.sentence.slice(at + item.length);
}

/** A new sentence with the word in it: the word, and at least three more. */
export function usedInSentence(heard: string, word: string): boolean {
  const said = plain(heard);
  const target = plain(word);
  return !!target && ` ${said} `.includes(` ${target} `) && said.split(" ").length >= target.split(" ").length + 3;
}
