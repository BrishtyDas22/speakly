import { LuCircleAlert, LuMessageCircle } from "react-icons/lu";
import { levelOf } from "./skill-cards";
import { Tip } from "./tip";
import { SentenceClip } from "./sentence-clip";
import { Words } from "./words";
import type { AssessmentResult } from "@/lib/roleplay-api";
import { sentenceOf, span, widen, type Sentence } from "@/lib/sentence-clips";

type Turn = NonNullable<NonNullable<AssessmentResult["report"]>["turns"]>[number];

const KINDS: Record<string, string> = {
  modal: "softening verb",
  conditional: "condition",
  hedge: "gentle wording",
  regret: "regret",
  apology: "apology",
  partial_agreement: "partial agreement",
  authority: "respect for their decision",
  time: "respect for their time",
  bare_imperative: "plain order",
  flat_negation: "flat no",
  accusatory: "blame",
  persistence: "pushing again",
};

/** How each answer sounded to this listener: two scores, what was noticed and a gentler wording where needed. */
export function PolitenessDetail({ turns, chatId }: { turns: Turn[]; chatId?: string }) {
  return (
    <>
      <p className="text-xs text-ink-faint">
        Experimental. Wording: how formal your words are. In context: the same, adjusted for who you were speaking to
        and what came before. Your score above does not use these yet.
      </p>
      {turns.map((t) => {
        const r = t.register;
        if (!r) return null;
        const sentences = widen(t.sentences ?? []);
        // the sentences where something was noticed, leaving out those already shown with a gentler wording
        const flagged = r.flagged_spans.map((f) => sentenceOf(sentences, f.text)?.sentence);
        const noticed = [
          ...new Map(
            r.detected_strategies
              .map((s) => sentenceOf(sentences, s.text))
              .filter((u): u is Sentence => u !== null && !flagged.includes(u.sentence))
              .map((u) => [u.sentence, u]),
          ).values(),
        ];
        return (
          <div key={t.position} className="space-y-2 rounded-xl border border-line bg-white p-3 shadow-soft">
            <p className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-brand-700">Q{t.position}</span>
              <span className={`rounded-full px-2.5 py-0.5 ${levelOf(r.linguistic_formality_score).pill}`}>
                Wording {r.linguistic_formality_score}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 ${levelOf(r.contextual_appropriateness_score).pill}`}>
                In context {r.contextual_appropriateness_score}
              </span>
            </p>
            <SentenceClip chatId={chatId} use={span(sentences)} />
            {r.detected_strategies.length > 0 ? (
              <p className="flex flex-wrap gap-1.5">
                {r.detected_strategies.map((s) => (
                  <span
                    key={`${s.kind}-${s.text}`}
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      s.bucket === "blunt" || s.bucket === "pushback" ? "bg-amber-100 text-amber-900" : "bg-brand-50"
                    }`}
                  >
                    {KINDS[s.kind] ?? s.kind}: “{s.text}”
                  </span>
                ))}
              </p>
            ) : (
              <p className="text-ink-faint">Plain wording: nothing softened or harsh.</p>
            )}
            {noticed.map((u) => (
              <div key={u.sentence}>
                <p>
                  “<Words text={u.sentence} />”
                </p>
                <SentenceClip chatId={chatId} use={u} />
              </div>
            ))}
            {r.flagged_spans.map((f) => (
              <div key={f.text} className="space-y-1.5">
                <Tip tone="amber" Icon={LuCircleAlert} title="May sound abrupt">
                  “<Words text={f.text} />” ({f.issue})
                </Tip>
                <SentenceClip chatId={chatId} use={sentenceOf(sentences, f.text)} />
                <Tip tone="green" Icon={LuMessageCircle} title="Try">
                  “<Words text={f.rewrite} />”
                </Tip>
              </div>
            ))}
            <p className="text-xs text-ink-soft">{r.fairness_note}</p>
          </div>
        );
      })}
    </>
  );
}
