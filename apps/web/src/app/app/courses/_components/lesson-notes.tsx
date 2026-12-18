import { LuBookOpen } from "react-icons/lu";
import { noteParagraphs } from "./notes-text";

/** The lesson's written explanation, shown above the video. Renders nothing when there are no notes. */
export function LessonNotes({ notes }: { notes: string | undefined }) {
  const paragraphs = noteParagraphs(notes);
  if (!paragraphs.length) return null;
  return (
    <div className="px-2 pt-4">
      <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-ink/10">
        <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
          <LuBookOpen className="size-4 text-brand-600" /> Read first
        </div>
        <div className="space-y-2 text-sm leading-relaxed text-ink-soft">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
