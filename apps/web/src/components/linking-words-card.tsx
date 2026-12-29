import { LuLink } from "react-icons/lu";
import { Words } from "./words";
import { linkerReport, splitLinkers, type LinkerCount } from "@/lib/linking-words";
import type { Sentence } from "@/lib/sentence-clips";
import { Breakdown } from "./assessment-details";
import { SentenceClip } from "./sentence-clip";
import { Chip } from "./ui/primitives";

const STYLE = { basic: "bg-slate-100 text-slate-800", strong: "bg-emerald-100 text-emerald-900" };

const Marked = ({ text }: { text: string }) =>
  splitLinkers(text).map((part, i) =>
    part.kind ? (
      <mark key={i} className={`rounded px-1 font-semibold ${STYLE[part.kind]}`}>
        <Words text={part.text} />
      </mark>
    ) : (
      <Words key={i} text={part.text} />
    ),
  );

/** Which words joined the learner's ideas, basic or advanced. Not part of any score. */
export function LinkingWordsCard({
  turns,
  chatId,
}: {
  turns: { position: number; answer: string; sentences?: Sentence[] }[];
  /** The learner's chat, to play the clips; missing in the admin view. */
  chatId?: string;
}) {
  const answered = turns.filter((t) => t.answer.trim());
  const report = linkerReport(answered.map((t) => t.answer));
  const group = (title: string, words: LinkerCount[], style: string) => (
    <div className="mt-3">
      <h3 className="text-xs font-semibold text-ink-soft">
        {title}: {words.reduce((n, w) => n + w.count, 0)}
      </h3>
      {words.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w.word} className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${style}`}>
              {w.word} × {w.count}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <section className="card animate-rise p-5">
      <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
        <LuLink className="size-4 text-ink-faint" /> Linking words
      </h2>
      {group("Basic", report.basic, STYLE.basic)}
      {group("Advanced", report.strong, STYLE.strong)}
      <Breakdown>
        {report.tips.length > 0 && (
          <>
            <p className="font-semibold">How to add variety</p>
            <ul className="list-disc space-y-1 pl-4">
              {report.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </>
        )}
        <p className="pt-1 font-semibold">Where you used them</p>
        {answered.flatMap((t) =>
          // older reports have no sentences: the whole answer is shown, without a clip
          (t.sentences ?? [{ sentence: t.answer } as Sentence])
            .filter((u) => splitLinkers(u.sentence).some((part) => part.kind))
            .map((u, i) => (
              <div key={`${t.position}-${i}`} className="flex gap-2">
                <Chip>Q{t.position}</Chip>
                <div className="min-w-0 flex-1 space-y-1">
                  <p>
                    <Marked text={u.sentence} />
                  </p>
                  <SentenceClip use={u} chatId={chatId} />
                </div>
              </div>
            )),
        )}
      </Breakdown>
      <p className="mt-3 border-t border-line pt-3 text-[11px] text-ink-faint">
        Found by matching words in your answers, so it cannot tell whether a link was used well. Not part of your score.
      </p>
    </section>
  );
}
