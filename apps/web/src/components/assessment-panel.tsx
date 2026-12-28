"use client";

import { Words } from "./words";
import { WordArea } from "./word-popup";
import { useEffect, useState } from "react";
import { LuGauge, LuLightbulb, LuVolume2 } from "react-icons/lu";
import { deductions } from "@/lib/deductions";
import { fetchAssessment, type AssessmentResult } from "@/lib/roleplay-api";
import { Breakdown, ClipButton, GrammarFix } from "./assessment-details";
import { PolitenessDetail } from "./politeness-detail";
import { DeliveryCard } from "./delivery-card";
import { GrammarRule } from "./grammar-rule";
import { sentenceOf, span, stamp, widen } from "@/lib/sentence-clips";
import { SentenceClip } from "./sentence-clip";
import { LinkingWordsCard } from "./linking-words-card";
import { FillerCard } from "./filler-card";
import { speak } from "./report-sections";
import { ScoreBar } from "./score-bar";
import { Chip } from "./ui/primitives";
import { VocabularyWords } from "./vocabulary-words";

/** Reports built before the words were reduced to text hold {word, count} objects. */
const wordsOf = (items: (string | { word: string })[]): string[] =>
  items.map((w) => (typeof w === "string" ? w : w.word));

/** A chat left with fewer than two scored answers gets no report, so there is nothing to wait for. */
const tooShort = (r: AssessmentResult): boolean =>
  r.sessionStatus === "abandoned" && r.progress.total < 2 && r.progress.finished === r.progress.total;

/** How formal the chat was, from who the requests were said to. */
function situation(listeners: string[] = []): string | null {
  if (listeners.length === 0) return null;
  const formal = listeners.filter((l) => l === "client" || l === "manager");
  if (formal.length)
    return `Formal situation: you were speaking to a ${formal.join(" and a ")}, so requests are judged strictly.`;
  if (listeners.includes("colleague"))
    return "Everyday work situation: you were speaking to a colleague, so requests are judged gently.";
  return "Informal situation: you were speaking to a friend, so casual wording is fine.";
}

/** Grammar / relevance / politeness / pace from the assessment queue (the speech assessment service, or the mock). */
export function AssessmentPanel({
  chatId,
  load,
}: {
  chatId: string;
  /** Where the result comes from; the learner's own chat by default (the admin passes its own). */
  load?: () => Promise<AssessmentResult>;
}) {
  const [res, setRes] = useState<AssessmentResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const r = await (load ?? (() => fetchAssessment(chatId)))();
        if (stop) return;
        setRes(r);
        if (r.status === "READY" || r.status === "PARTIAL" || tooShort(r)) return;
      } catch (e) {
        if (stop) return;
        setError(e instanceof Error ? e.message : "Could not load the assessment.");
        return;
      }
      timer = setTimeout(tick, 2500);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  if (error) return <section className="card p-5 text-[13px] text-ink-soft">{error}</section>;
  if (res && !res.report && tooShort(res)) {
    return (
      <section className="card p-5 text-[13px] text-ink-soft">
        This chat ended too early to give feedback. Answer at least one question and ask to stop, or finish the main
        questions.
      </section>
    );
  }
  if (!res || !res.report) {
    return (
      <section className="card p-5 text-[13px] text-ink-soft">
        Scoring your answers… {res ? `${res.progress.finished}/${res.progress.total}` : ""}
      </section>
    );
  }

  const r = res.report;
  const why = deductions(r);
  const skills: [string, number | null, string][] = [
    ["Grammar", r.grammar.average, "How correct your sentences are"],
    ["Relevance", r.relevance.average, "How well your answers fit the questions"],
    ["Politeness", r.politeness.average, "An estimate of how polite your tone is"],
  ];
  const pron = r.pronunciation && r.pronunciation !== "NOT_AVAILABLE" ? r.pronunciation : null;
  const vocab = r.vocabulary && r.vocabulary !== "NOT_AVAILABLE" ? r.vocabulary : null;
  const tone = r.tone && r.tone !== "NOT_AVAILABLE" ? r.tone : null;
  const delivery = r.delivery && r.delivery !== "NOT_AVAILABLE" ? r.delivery : null;
  if (pron?.average != null) skills.push(["Pronunciation", pron.average, "How clearly your words sound"]);
  else if (r.pronunciationNote) skills.push(["Pronunciation", null, ""]);
  if (vocab?.varietyPer50 != null)
    skills.push(["Vocabulary", Math.min(100, Math.round(vocab.varietyPer50 * 2)), "How varied your words are"]);
  else if (vocab?.words?.length || vocab?.phrases?.length) skills.push(["Vocabulary", null, ""]);
  const commands = r.directCommands ?? [];
  const informal = r.informalWords ?? [];
  const notScored = [...r.failedTurns, ...r.notAssessedTurns];
  const hasVocab =
    !!vocab &&
    (vocab.overused.length > 0 ||
      vocab.repeated.length > 0 ||
      (vocab.frequent?.length ?? 0) > 0 ||
      (vocab.words?.length ?? 0) > 0 ||
      (vocab.phrases?.length ?? 0) > 0);
  // phrases first: they are the quickest to fix
  const toReplace = [...(vocab?.phrases ?? []), ...(vocab?.words ?? [])];
  const turns = (r.turns ?? []).filter((t) => t.relevance !== null);
  // changes with nothing to learn are folded away under the ones that have
  const highlighted = r.corrections.filter((c) => c.edits?.length !== 0);
  const ignorable = highlighted.filter((c) => c.lesson?.note);
  const correction = (c: (typeof highlighted)[number], i: number) => (
    <div key={i} className="flex gap-2">
      <Chip>Q{c.position}</Chip>
      <div className="min-w-0 flex-1 space-y-2">
        {c.edits ? (
          <GrammarFix said={c.said} edits={c.edits} />
        ) : (
          <p>
            <Words text={c.corrected} />
          </p>
        )}
        <SentenceClip
          chatId={load ? undefined : chatId}
          use={sentenceOf(r.turns?.find((t) => t.position === c.position)?.sentences ?? [], c.said)}
        />
        {c.lesson && <GrammarRule lesson={c.lesson} />}
      </div>
    </div>
  );
  const details: Record<string, React.ReactNode> = {
    Grammar: highlighted.length > 0 && (
      <>
        {highlighted.filter((c) => !c.lesson?.note).map(correction)}
        {ignorable.length > 0 && (
          <details className="rounded-lg border border-line bg-white">
            <summary className="cursor-pointer p-2.5 text-xs font-medium text-ink-soft">
              {ignorable.length} other suggestion{ignorable.length === 1 ? "" : "s"} you can ignore
            </summary>
            <div className="space-y-2 border-t border-line p-2.5">
              <p className="text-xs text-ink-faint">These may still count towards your score.</p>
              {ignorable.map(correction)}
            </div>
          </details>
        )}
      </>
    ),
    Relevance: turns.length > 0 && (
      <>
        {turns.map((t) => (
          <details key={t.position} name="question" className="rounded-lg border border-line bg-white">
            <summary className="flex cursor-pointer list-none items-start gap-2 p-2.5">
              <Chip>Q{t.position}</Chip>
              <span className="min-w-0 flex-1 font-medium">{t.question}</span>
              <span className="shrink-0 text-xs text-ink-faint tabular-nums">
                {t.relevance} / 100{t.relevanceLabel ? ` · ${t.relevanceLabel}` : ""}
              </span>
            </summary>
            <div className="space-y-1.5 border-t border-line p-2.5">
              {t.answer && (
                <p>
                  <span className="font-semibold">You answered: </span>“<Words text={t.answer} />”
                </p>
              )}
              <SentenceClip chatId={load ? undefined : chatId} use={span(widen(t.sentences ?? []))} />
              {t.feedback ? (
                <>
                  <p>
                    <span className="font-semibold">Where it fell short: </span>
                    {t.feedback.shortfall}
                  </p>
                  <p>
                    <span className="font-semibold">Next time: </span>
                    {t.feedback.improve}
                  </p>
                  {t.feedback.example && (
                    <p className="rounded-lg bg-surface p-2">
                      <span className="font-semibold">For example, you could say: </span>“
                      <Words text={t.feedback.example} />”
                    </p>
                  )}
                </>
              ) : (
                <>
                  {t.gaps && (
                    <p>
                      <span className="font-semibold">Where it fell short: </span>
                      {t.gaps.length > 0
                        ? t.gaps.map((g) => g.point).join(" ")
                        : (t.relevance ?? 0) >= 60
                          ? "Nothing obvious, you answered the question."
                          : "No missing part found. This automatic score can be wrong."}
                    </p>
                  )}
                  {(t.hint || (t.gaps?.length ?? 0) > 0) && (
                    <p>
                      <span className="font-semibold">Next time: </span>
                      {[
                        ...(t.gaps ?? []).map((g) => g.tip),
                        (t.relevance ?? 0) < 60 && "Answer the question in your first sentence.",
                      ]
                        .filter(Boolean)
                        .join(" ")}{" "}
                      {t.hint}
                    </p>
                  )}
                </>
              )}
            </div>
          </details>
        ))}
      </>
    ),
    Politeness: (commands.length > 0 || informal.length > 0 || turns.some((t) => t.register)) && (
      <>
        {[...commands, ...informal].map((c) => (
          <p key={c}>{c}</p>
        ))}
        {turns.some((t) => t.register) && <PolitenessDetail turns={turns} chatId={load ? undefined : chatId} />}
      </>
    ),
    Pronunciation: pron && pron.flaggedWords.length > 0 && (
      <>
        <p className="text-xs text-ink-faint">
          {load
            ? "Tap “Correct” to hear how a word should sound."
            : "“You” plays how you said the word, “Correct” how it should sound."}
        </p>
        <ul className="grid gap-x-6 gap-y-1.5 lg:grid-cols-2">
          {pron.flaggedWords.map((w) => (
            <li key={w.word} className="flex flex-wrap items-center gap-2">
              <span className="min-w-28 rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900">
                {w.word}
              </span>
              {!load && w.attemptId && w.start !== undefined && w.end !== undefined && (
                <>
                  <span className="text-xs text-ink-faint tabular-nums">{stamp(w.start)}</span>
                  <ClipButton chatId={chatId} attemptId={w.attemptId} start={w.start} end={w.end} word={w.word} />
                </>
              )}
              <button
                type="button"
                onClick={() => speak(w.word)}
                aria-label={`Hear how to say ${w.word}`}
                className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs hover:bg-slate-50"
              >
                <LuVolume2 className="size-3" /> Correct
              </button>
            </li>
          ))}
        </ul>
      </>
    ),
    Vocabulary:
      hasVocab &&
      (toReplace.length ? (
        <VocabularyWords chatId={chatId} words={toReplace} audio={!load} />
      ) : (
        <>
          {(vocab.frequent ?? []).map((f) => (
            <p key={f.word}>
              You often said “{f.word}” ({f.count} times in {f.answers} answers).
            </p>
          ))}
          {vocab.overused.length > 0 && <p>You used these words a lot: {wordsOf(vocab.overused).join(", ")}.</p>}
          {vocab.repeated.length > 0 && <p>You repeated: {wordsOf(vocab.repeated).join(", ")}.</p>}
        </>
      )),
  };

  return (
    <WordArea chatId={load ? undefined : chatId}>
      <article className="space-y-5">
        <section className="card animate-rise grid grid-cols-2 divide-line lg:grid-cols-2 lg:divide-x">
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-ink-faint">
              <LuGauge className="size-3.5" /> Overall score
            </div>
            <div className="mt-1.5 text-base font-semibold tabular-nums">
              {r.overall ?? "–"}
              <span className="text-xs font-medium text-ink-faint"> / 100</span>
            </div>
            {why.Overall && <p className="mt-1 text-xs text-ink-soft">{why.Overall}</p>}
            {res.status === "PARTIAL" && (
              <div className="mt-1 text-[11px] text-ink-faint">Some answers are not scored.</div>
            )}
          </div>
          <div className="p-4">
            <div className="text-xs text-ink-faint">Speaking pace</div>
            <div className="mt-1.5 text-base font-semibold tabular-nums">
              {r.fluency.paceWpm ?? "–"}
              <span className="text-xs font-medium text-ink-faint"> words per minute</span>
            </div>
          </div>
        </section>

        <section className="card animate-rise p-5">
          <h2 className="text-[15px] font-semibold">Skill scores</h2>
          <p className="mt-0.5 text-xs text-ink-faint">0–100, averaged over your answers</p>
          {r.mock && (
            <p className="mt-2 text-xs text-amber-800">Sample scores – the assessment service is not connected.</p>
          )}
          <div className="mt-3 divide-y divide-line">
            {skills.map(([label, v, hint]) => (
              <div key={label} className="min-w-0 py-3 first:pt-0 last:pb-0">
                {v === null ? (
                  <div className="text-[13px]">
                    <span className="font-medium text-ink">{label}</span>
                    <p className="mt-1 text-xs text-ink-faint">
                      {label === "Politeness"
                        ? r.politeness.casual
                          ? "Not scored: relaxed wording with a friend is fine and loses no points."
                          : "Fewer than two requests in these answers, so politeness is not scored."
                        : label === "Pronunciation"
                          ? r.pronunciationNote
                          : "Not scored"}
                    </p>
                  </div>
                ) : (
                  <ScoreBar label={label} value={v} max={100} hint={hint} />
                )}
                {label === "Politeness" && situation(r.politeness.listeners) && (
                  <p className="mt-1.5 text-xs text-ink-soft">{situation(r.politeness.listeners)}</p>
                )}
                {why[label] && <p className="mt-1.5 text-xs text-ink-soft">{why[label]}</p>}
                {details[label] && <Breakdown>{details[label]}</Breakdown>}
              </div>
            ))}
          </div>
        </section>

        {delivery && (
          <DeliveryCard delivery={delivery}>
            {(r.fluency.hintList.length > 0 || tone) && (
              <Breakdown>
                {tone && (
                  <p>
                    Your voice sounded <span className="font-semibold">{tone.label}</span> overall.
                  </p>
                )}
                {r.fluency.hintList.map((h) => (
                  <p key={h} className="flex gap-2.5">
                    <LuLightbulb className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
                    {h}
                  </p>
                ))}
              </Breakdown>
            )}
          </DeliveryCard>
        )}

        {delivery && (r.turns?.length ?? 0) > 0 && (
          <FillerCard
            chatId={load ? undefined : chatId}
            turns={(r.turns ?? []).map((t) => ({ ...t, answer: t.answer ?? "" }))}
            heard={delivery.fillersHeard}
            fromModel={delivery.fillersFromModel === true}
          />
        )}

        {(r.turns ?? []).some((t) => t.answer?.trim()) && (
          <LinkingWordsCard
            chatId={load ? undefined : chatId}
            turns={(r.turns ?? []).map((t) => ({
              position: t.position,
              answer: t.answer ?? "",
              sentences: t.sentences,
            }))}
          />
        )}

        {notScored.length > 0 && (
          <section className="card border-amber-200 p-4 text-[13px] text-amber-800">
            {notScored.map((t) => (
              <p key={t.position}>
                Question {t.position} was not scored: {t.reason}
              </p>
            ))}
          </section>
        )}
      </article>
    </WordArea>
  );
}
