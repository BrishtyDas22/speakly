import { stamp, type Sentence } from "@/lib/sentence-clips";
import { ClipButton } from "./assessment-details";

/** The time of a sentence in the learner's recording, with a button that plays just that part. */
export function SentenceClip({ use, chatId }: { use: Sentence | null; chatId?: string }) {
  if (use?.start === undefined || use.end === undefined) return null;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-canvas py-1 pr-1.5 pl-3 text-xs text-ink-faint tabular-nums">
      {stamp(use.start)}–{stamp(use.end)}
      {chatId && use.attemptId && (
        <ClipButton
          chatId={chatId}
          attemptId={use.attemptId}
          start={use.start}
          end={use.end}
          word="this part"
          label="Play"
        />
      )}
    </p>
  );
}
