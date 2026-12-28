"use client";

import { useState } from "react";
import { LuSpellCheck } from "react-icons/lu";
import { MAX_WORDS, parseWords } from "@/app/app/courses/_components/word-list";

/**
 * Lets the admin write the words of one lesson's word practice, one per line or separated by commas.
 * The text is kept here while typing, so a new line or comma is not lost before the next word.
 */
export function LessonWordsField({
  words,
  onChange,
}: {
  words: string[] | undefined;
  onChange: (words: string[] | undefined) => void;
}) {
  const [text, setText] = useState((words ?? []).join("\n"));
  const count = parseWords(text).length;
  const tooMany = count > MAX_WORDS;
  return (
    <label className="block rounded-xl bg-brand-50/60 px-3 py-2 text-xs font-semibold text-ink-soft">
      <span className="flex items-center gap-1.5">
        <LuSpellCheck className="size-3.5 text-brand-600" /> Word practice{" "}
        <span className="font-normal text-ink-faint">
          (optional. One word per line or separated by commas, 10 words work well)
        </span>
      </span>
      <textarea
        rows={3}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const next = parseWords(e.target.value).slice(0, MAX_WORDS);
          onChange(next.length ? next : undefined);
        }}
        placeholder={"airport\npassport\nluggage"}
        className="mt-1.5 w-full resize-y rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-normal focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
      />
      <span
        role={tooMany ? "alert" : undefined}
        className={`mt-0.5 block text-right font-normal ${tooMany ? "font-semibold text-rose-600" : "text-ink-faint"}`}
      >
        {tooMany
          ? `Only the first ${MAX_WORDS} words are saved. ${count - MAX_WORDS} more will be left out.`
          : `${count} word${count === 1 ? "" : "s"} (up to ${MAX_WORDS})`}
      </span>
    </label>
  );
}
