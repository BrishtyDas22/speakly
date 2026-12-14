"use client";

import { cn } from "@/lib/cn";
import type { TimedWord } from "@/lib/types";

/** A pause longer than this starts a new line. */
const GAP_SECONDS = 0.7;

interface Line {
  start: number;
  text: string;
}

/** Split the words into lines: after . ? ! or a pause of more than 0.7 s. */
export function groupIntoLines(words: TimedWord[]): Line[] {
  const lines: Line[] = [];
  let current: Line | null = null;
  let previousEnd: number | null = null;
  // The last word ended with . ? or !, so the next word opens a new line.
  let breakAfterPrevious = false;

  for (const word of words) {
    const text = word.word.trim();
    if (!text) {
      previousEnd = word.end;
      continue;
    }
    const gap = previousEnd === null ? 0 : word.start - previousEnd;
    const startsNewLine = current === null || gap > GAP_SECONDS || breakAfterPrevious;
    if (startsNewLine || !current) {
      current = { start: word.start, text: "" };
      lines.push(current);
    }
    current.text = current.text ? `${current.text} ${text}` : text;
    breakAfterPrevious = /[.?!]$/.test(text);
    previousEnd = word.end;
  }

  return lines;
}

/** Seconds → m:ss */
function stamp(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * <TimedTranscript /> — the real transcript of a recording, one line per
 * sentence or pause, each with the time it was spoken.
 */
export function TimedTranscript({ words, className }: { words: TimedWord[]; className?: string }) {
  const lines = groupIntoLines(words);
  if (lines.length === 0) return null;

  return (
    <ol className={cn("space-y-2", className)}>
      {lines.map((line, i) => (
        <li key={i} className="flex gap-3">
          <span className="w-10 shrink-0 pt-0.5 text-right text-xs font-semibold text-brand-700 tabular-nums">
            {stamp(line.start)}
          </span>
          <span className="text-sm leading-relaxed text-ink">{line.text}</span>
        </li>
      ))}
    </ol>
  );
}
