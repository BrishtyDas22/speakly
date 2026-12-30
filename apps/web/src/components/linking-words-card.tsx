import { LuLightbulb, LuLink, LuSprout, LuThumbsUp } from "react-icons/lu";
import { Words } from "./words";
import { linkerReport, splitLinkers, type LinkerCount } from "@/lib/linking-words";
import type { Sentence } from "@/lib/sentence-clips";
import type { Skill } from "./skill-cards";
import { Tip } from "./tip";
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
export function linkingSkill({
  turns,
  chatId,
}: {
  turns: { position: number; answer: string; sentences?: Sentence[] }[];
  /** The learner's chat, to play the clips; missing in the admin view. */
  chatId?: string;
}): Skill {
  const answered = turns.filter((t) => t.answer.trim());
  const report = linkerReport(answered.map((t) => t.answer));
  const sum = (words: LinkerCount[]) => words.reduce((n, w) => n + w.count, 0);
  const group = (title: string, words: LinkerCount[], style: string) => (
    <div className="rounded-xl border border-line bg-white p-3 shadow-soft">
      <p className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">
        {title}: {sum(words)}
      </p>
      {words.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w.word} className={`rounded-lg px-3 py-1 text-[13px] font-semibold ${style}`}>
              {w.word} × {w.count}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return {
    label: "Linking words",
    icon: LuLink,
    value: null,
    hint: "Words that join your ideas",
    count: {
      number: sum(report.basic) + sum(report.strong),
      unit: "used",
      badge: sum(report.strong)
        ? { name: "Good variety", Icon: LuThumbsUp, pill: "bg-brand-100 text-brand-800" }
        : { name: "Add variety", Icon: LuSprout, pill: "bg-sun-100 text-sun-700" },
    },
    detail: (
      <>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {group("Basic", report.basic, STYLE.basic)}
          {group("Advanced", report.strong, STYLE.strong)}
        </div>
        {report.tips.length > 0 && (
          <Tip tone="brand" Icon={LuLightbulb} title="How to add variety">
            <ul className="space-y-1">
              {report.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </Tip>
        )}
        <p className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">Where you used them</p>
        {answered.flatMap((t) =>
          // older reports have no sentences: the whole answer is shown, without a clip
          (t.sentences ?? [{ sentence: t.answer } as Sentence])
            .filter((u) => splitLinkers(u.sentence).some((part) => part.kind))
            .map((u, i) => (
              <div
                key={`${t.position}-${i}`}
                className="flex gap-2.5 rounded-xl border border-line bg-white p-3 shadow-soft"
              >
                <Chip tone="brand" className="h-fit">
                  Q{t.position}
                </Chip>
                <div className="min-w-0 flex-1 space-y-1.5 text-[13px]">
                  <p>
                    <Marked text={u.sentence} />
                  </p>
                  <SentenceClip use={u} chatId={chatId} />
                </div>
              </div>
            )),
        )}
        <p className="text-[11px] text-ink-faint">
          Found by matching words in your answers, so it cannot tell whether a link was used well. Not part of your
          score.
        </p>
      </>
    ),
  };
}
