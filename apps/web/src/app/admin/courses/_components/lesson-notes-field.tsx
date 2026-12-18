"use client";

import { LuBookOpen } from "react-icons/lu";

/** Max length of a lesson's notes. The API checks the same limit. */
export const NOTES_MAX = 5000;

/** Lets the admin write or edit the written explanation of one lesson. A blank line starts a new paragraph. */
export function LessonNotesField({
  notes,
  onChange,
}: {
  notes: string | undefined;
  onChange: (notes: string | undefined) => void;
}) {
  const value = notes ?? "";
  return (
    <label className="block rounded-xl bg-brand-50/60 px-3 py-2 text-xs font-semibold text-ink-soft">
      <span className="flex items-center gap-1.5">
        <LuBookOpen className="size-3.5 text-brand-600" /> Written explanation{" "}
        <span className="font-normal text-ink-faint">(shown to learners, a blank line starts a new paragraph)</span>
      </span>
      <textarea
        rows={4}
        maxLength={NOTES_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value || undefined)}
        placeholder="Explain the grammar point, then add an example or two."
        className="mt-1.5 w-full resize-y rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-normal focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
      />
      <span className="mt-0.5 block text-right font-normal text-ink-faint">
        {value.length}/{NOTES_MAX}
      </span>
    </label>
  );
}
