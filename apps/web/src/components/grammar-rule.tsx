"use client";

import { Words } from "./words";
import { useState } from "react";
import type { GrammarLesson } from "@/lib/roleplay-api";

const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,!?]/g, "")
    .trim()
    .replace(/\s+/g, " ");

/** The rule behind one correction, two examples of it and a short fill-in-the-blank drill. */
export function GrammarRule({ lesson }: { lesson: GrammarLesson }) {
  if (lesson.note)
    return (
      <p className="rounded-lg border border-line bg-white p-2.5 text-ink-soft">
        <span className="font-semibold">You can ignore this change. </span>
        {lesson.note}
      </p>
    );
  return (
    <div className="space-y-2 rounded-lg border border-line bg-white p-2.5">
      {lesson.better && (
        <p>
          <span className="font-semibold">Better correction: </span>
          <Words text={lesson.better} />
        </p>
      )}
      <p>
        <span className="font-semibold">Rule: {lesson.rule}.</span> {lesson.explanation}
      </p>
      {lesson.examples.length > 0 && (
        <ul className="list-disc pl-4 text-ink-soft">
          {lesson.examples.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {lesson.drills.length > 0 && (
        <div className="space-y-2 rounded-lg bg-brand-50 p-2">
          <p className="text-xs font-semibold">Try it: fill in the blank</p>
          {lesson.drills.map((d) => (
            <Blank key={d.sentence} {...d} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Words that leave nothing to work out if they are printed next to their own blank. */
const GIVEAWAY =
  /^(a|an|the|for|since|as|to|of|in|on|at|by|with|from|than|it|they|he|she|we|i|you|and|but|so|because)$/i;

/** A verb in its own brackets is a normal exercise ("did not ___ (sleep)"); "___ six months (for)" is not. */
const bracket = (hint: string, answer: string, same: boolean): string =>
  same && GIVEAWAY.test(answer.trim()) ? `starts with “${answer.trim()[0]}”` : hint;

function Blank({ sentence, answer, hint }: GrammarLesson["drills"][number]) {
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<"right" | "wrong" | "shown" | null>(null);
  const [before, after] = sentence.split("___");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) setResult(plain(typed) === plain(answer) ? "right" : "wrong");
      }}
      className="space-y-1"
    >
      <p>
        {before}
        <input
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setResult(null);
          }}
          aria-label={`Missing word in: ${sentence}`}
          autoComplete="off"
          className="mx-1 w-28 rounded border border-line bg-white px-1.5 py-0.5"
        />
        {after}
        {hint && <span className="text-ink-faint"> ({bracket(hint, answer, plain(hint) === plain(answer))})</span>}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <button type="submit" className="rounded-full border border-line bg-white px-2.5 py-1 hover:bg-slate-50">
          Check
        </button>
        <span role="status" className={result === "right" ? "font-semibold text-emerald-700" : "text-rose-700"}>
          {result === "right" && "Correct!"}
          {result === "wrong" && "Not yet, try again."}
        </span>
        {result === "wrong" && (
          <button type="button" onClick={() => setResult("shown")} className="text-ink-faint underline">
            Show answer
          </button>
        )}
        {result === "shown" && <span>Answer: {answer}</span>}
      </p>
    </form>
  );
}
