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
    <details name="breakdown" className="group mt-3">
      <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-full bg-brand-50 px-4 text-xs font-semibold text-brand-700 transition select-none group-open:bg-brand-600 group-open:text-white hover:bg-brand-100 group-open:hover:bg-brand-700 [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">See breakdown</span>
        <span className="hidden group-open:inline">Hide breakdown</span>
        <LuChevronDown className="size-4 transition-transform duration-300 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="animate-rise mt-3 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-line bg-canvas p-3 text-[13px] text-ink">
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
  const line = (label: string, parts: Part[], style: string, row: string) => (
    <span className={`flex items-baseline gap-2 px-3 py-2 ${row}`}>
      <span className="w-16 shrink-0 text-[11px] font-semibold tracking-wide text-ink-faint uppercase">{label}</span>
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
        <span key={s.key} className="block overflow-hidden rounded-xl border border-line">
          {line("You said", s.said, "bg-rose-100 text-rose-700", "bg-rose-50/60")}
          {line("Say this", s.correct, "bg-emerald-100 text-emerald-800", "bg-emerald-50/60")}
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
