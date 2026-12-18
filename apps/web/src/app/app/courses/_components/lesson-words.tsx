import { LuSpellCheck } from "react-icons/lu";

/** The words of a lesson's word practice. The learner gives a short speech that uses them. Renders nothing without words. */
export function LessonWords({ words }: { words: string[] | undefined }) {
  if (!words?.length) return null;
  return (
    <div className="px-2 pt-4">
      <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-ink/10">
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold">
          <LuSpellCheck className="size-4 text-brand-600" /> Word practice
        </div>
        <p className="mb-2 text-sm text-ink-soft">
          Use all {words.length} words in a short speech. Start the speaking task below when you are ready.
        </p>
        <ul className="flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w} className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">
              {w}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
