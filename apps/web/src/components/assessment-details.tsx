"use client";

import { Words } from "./words";
import { Fragment } from "react";
import { LuChevronDown } from "react-icons/lu";
import { grammarSnippets, type Part } from "@/lib/grammar-snippets";
import { PlayButton } from "./play-button";
import { fetchAttemptAudio, type GrammarEdit } from "@/lib/roleplay-api";

/** The dropdown under a score. Opening one closes the others, and long content scrolls inside it. */
export function Breakdown({ children }: { children: React.ReactNode }) {
  return (
    <details name="breakdown" className="group mt-2">
      <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-brand-600">
        <LuChevronDown className="size-3.5 transition group-open:rotate-180" /> Breakdown
      </summary>
      <div className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3 text-[13px] text-ink">
        {children}
      </div>
    </details>
  );
}

/** Only the words around each mistake, wrong above right. */
export function GrammarFix({ said, edits }: { said: string; edits: GrammarEdit[] }) {
  // counted the way the grammar service counts words: punctuation alone is not one
  const words = said
    .split(/\s+/)
    .filter((t) => /[a-z0-9']/i.test(t))
    .map((t) => t.replace(/^[^\w']+|[^\w']+$/g, ""));
  const line = (label: string, parts: Part[], style: string) => (
    <span className="flex gap-2">
      <span className="w-14 shrink-0 text-xs text-ink-faint">{label}</span>
      <span>
        {parts.map((p, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            {p.marked ? (
              <mark className={`rounded px-1 font-semibold ${style}`}>
                <Words text={p.text} />
              </mark>
            ) : (
              <Words text={p.text} />
            )}
          </Fragment>
        ))}
      </span>
    </span>
  );
  return (
    <>
      {grammarSnippets(words, edits).map((s) => (
        <span key={s.key} className="block rounded-lg border border-line p-2">
          {line("You said", s.said, "bg-rose-100 text-rose-700")}
          {line("Correct", s.correct, "bg-emerald-100 text-emerald-800")}
        </span>
      ))}
    </>
  );
}

/** Plays just the part of the learner's own recording where they said one word. */
export function ClipButton(props: {
  chatId: string;
  attemptId: string;
  start: number;
  end: number;
  word: string;
  label?: string;
}) {
  return (
    <PlayButton
      load={() => fetchAttemptAudio(props.chatId, props.attemptId)}
      // a little room, so the word is not clipped
      start={props.start - 0.15}
      end={props.end + 0.2}
      label={props.label ?? "You"}
      describe={`how you said ${props.word}`}
    />
  );
}
