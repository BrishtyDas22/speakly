"use client";

import { LuPause, LuPlay } from "react-icons/lu";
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
export function TimedTranscript({
  words,
  className,
  currentTime = 0,
  playing = false,
  onPlayFrom,
  onPause,
}: {
  words: TimedWord[];
  className?: string;
  /** Where the recording is now; that line is highlighted. */
  currentTime?: number;
  /** The recording is playing: the highlighted line shows a pause button. */
  playing?: boolean;
  /** When given, clicking a line plays the recording from there. */
  onPlayFrom?: (seconds: number) => void;
  onPause?: () => void;
}) {
  const lines = groupIntoLines(words);
  if (lines.length === 0) return null;
  const active = currentTime > 0 ? lines.findLastIndex((line) => line.start <= currentTime + 0.3) : -1;

  // The line that is playing pauses; after a pause it goes on from the same place. Any other line plays from its start.
  const click = (i: number, start: number) => {
    if (onPause && i === active) return playing ? onPause() : onPlayFrom?.(currentTime);
    // A little early, so the first word is not cut.
    onPlayFrom?.(Math.max(0, start - 0.2));
  };

  return (
    <ol className={cn("space-y-2", className)}>
      {lines.map((line, i) => {
        const content = (
          <>
            <span className="w-10 shrink-0 pt-0.5 text-right text-xs font-semibold text-brand-700 tabular-nums">
              {stamp(line.start)}
            </span>
            <span className="text-sm leading-relaxed text-ink">{line.text}</span>
          </>
        );
        const pausable = i === active && playing && !!onPause;
        return (
          <li key={i}>
            {onPlayFrom ? (
              <button
                type="button"
                onClick={() => click(i, line.start)}
                title={pausable ? "Pause" : "Play from here"}
                aria-label={pausable ? `Pause: ${line.text}` : `Play from here: ${line.text}`}
                className={cn(
                  "flex w-full gap-3 rounded-lg py-1 text-left transition-colors hover:bg-canvas",
                  i === active && "bg-brand-600/10",
                )}
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                  {pausable ? <LuPause className="size-3 fill-current" /> : <LuPlay className="size-3 fill-current" />}
                </span>
                {content}
              </button>
            ) : (
              <div className="flex gap-3">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
