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
      <p className="text-ink-faint">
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
          <div key={t.position} className="space-y-1 rounded-lg border border-line bg-white p-2.5">
            <p className="font-semibold">
              Q{t.position} · Wording {r.linguistic_formality_score} · In context {r.contextual_appropriateness_score}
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
              <div key={f.text}>
                <p>
                  <span className="font-semibold">May sound abrupt: </span>“<Words text={f.text} />” ({f.issue})
                </p>
                <SentenceClip chatId={chatId} use={sentenceOf(sentences, f.text)} />
                <p>
                  <span className="font-semibold">Try: </span>“<Words text={f.rewrite} />”
                </p>
              </div>
            ))}
            <p className="text-xs text-ink-soft">{r.fairness_note}</p>
          </div>
        );
      })}
    </>
  );
}
