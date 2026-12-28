"use client";

import { LuPencilLine } from "react-icons/lu";
import { gapCount } from "@/app/app/courses/_components/gap-text";

/** Max length of the text. The API checks the same limit. */
export const GAP_TEXT_MAX = 2000;

/** Lets the admin write the fill-in-the-gaps exercise of one lesson. Empty means no exercise. */
export function LessonGapField({
  text,
  onChange,
}: {
  text: string | undefined;
  onChange: (text: string | undefined) => void;
}) {
  const value = text ?? "";
  const gaps = gapCount(value);
  return (
    <label className="block rounded-xl bg-brand-50/60 px-3 py-2 text-xs font-semibold text-ink-soft">
      <span className="flex items-center gap-1.5">
        <LuPencilLine className="size-3.5 text-brand-600" /> Fill-in-the-gaps{" "}
        <span className="font-normal text-ink-faint">
          (optional. Write each gap as [right|wrong|wrong], right answer first)
        </span>
      </span>
      <textarea
        rows={3}
        maxLength={GAP_TEXT_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value || undefined)}
        placeholder="He [plays|play] football every Sunday."
        className="mt-1.5 w-full resize-y rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-normal focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
      />
      <span
        className={`mt-0.5 block text-right font-normal ${value && gaps === 0 ? "font-semibold text-rose-600" : "text-ink-faint"}`}
      >
        {value && gaps === 0 ? "No gap found yet. Write one like [plays|play]." : `${gaps} gap${gaps === 1 ? "" : "s"}`}
      </span>
    </label>
  );
}
