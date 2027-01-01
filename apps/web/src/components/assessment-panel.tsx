"use client";

import { Words } from "./words";
import { WordArea } from "./word-popup";
import { useEffect, useState } from "react";
import {
  LuArrowRight,
  LuChevronDown,
  LuCircleAlert,
  LuGauge,
  LuLightbulb,
  LuMessageCircle,
  LuVolume2,
} from "react-icons/lu";
import { cn } from "@/lib/cn";
import { Tip } from "./tip";
import { deductions } from "@/lib/deductions";
import { fetchAssessment, type AssessmentResult } from "@/lib/roleplay-api";
import { ClipButton, GrammarFix } from "./assessment-details";
import { PolitenessDetail } from "./politeness-detail";
import { deliverySkill } from "./delivery-card";
import { GrammarRule } from "./grammar-rule";
import { sentenceOf, span, stamp, widen } from "@/lib/sentence-clips";
import { SentenceClip } from "./sentence-clip";
import { linkingSkill } from "./linking-words-card";
import { fillerSkill } from "./filler-card";
import { speak } from "./report-sections";
import { ScoreRing } from "./score-bar";
import { ScaleLine } from "./score-card";
import { levelOf, SkillCards, type Skill } from "./skill-cards";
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
        This chat ended too early to give feedback. Answer at least two questions before you end a chat.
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
    ["Politeness", r.politeness.average, "How polite your tone is"],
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
  // what to be proud of and what to try next
  const scored = skills.filter((s): s is [string, number, string] => s[1] !== null).sort((a, b) => b[1] - a[1]);
  const best = scored[0];
  const next = scored.length > 1 ? scored[scored.length - 1] : undefined;
  const overall = r.overall === null || r.overall === undefined ? null : levelOf(r.overall);
  const said = (r.turns ?? []).filter((t) => t.answer?.trim());
  const spoken: Skill[] = [];
  if (delivery) {
    spoken.push(deliverySkill(delivery, tone?.label, r.fluency.hintList));
    if (r.turns?.length)
      spoken.push(
        fillerSkill({
          chatId: load ? undefined : chatId,
          turns: r.turns.map((t) => ({ ...t, answer: t.answer ?? "" })),
          heard: delivery.fillersHeard,
          fromModel: delivery.fillersFromModel === true,
        }),
      );
  }
  if (said.length > 0)
    spoken.push(
      linkingSkill({
        chatId: load ? undefined : chatId,
        turns: said.map((t) => ({ position: t.position, answer: t.answer ?? "", sentences: t.sentences })),
      }),
    );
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
    <div key={i} className="flex gap-2.5 rounded-xl border border-line bg-white p-3 shadow-soft">
      <Chip tone="brand" className="h-fit">
        Q{c.position}
      </Chip>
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
          <details
            key={t.position}
            name="question"
            className="group/q overflow-hidden rounded-xl border border-line bg-white shadow-soft open:border-brand-300"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2.5 p-3 hover:bg-brand-50">
              <Chip tone="brand">Q{t.position}</Chip>
              <span className="min-w-0 flex-1 font-medium">{t.question}</span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                  levelOf(t.relevance ?? 0).pill,
                )}
                title={t.relevanceLabel ?? undefined}
              >
                {t.relevance} / 100
              </span>
              <LuChevronDown className="size-4 shrink-0 text-ink-faint transition group-open/q:rotate-180" />
            </summary>
            <div className="space-y-2.5 border-t border-line p-3">
              {t.answer && (
                <blockquote className="rounded-r-lg border-l-4 border-brand-300 bg-canvas px-3 py-2">
                  <p className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">You answered</p>
                  <p>
                    “<Words text={t.answer} />”
                  </p>
                </blockquote>
              )}
              <SentenceClip chatId={load ? undefined : chatId} use={span(widen(t.sentences ?? []))} />
              {t.feedback ? (
                <>
                  <Tip tone="amber" Icon={LuCircleAlert} title="Where it fell short">
                    {t.feedback.shortfall}
                  </Tip>
                  <Tip tone="brand" Icon={LuArrowRight} title="Next time">
                    {t.feedback.improve}
                  </Tip>
                  {t.feedback.example && (
                    <Tip tone="green" Icon={LuMessageCircle} title="For example, you could say">
                      “<Words text={t.feedback.example} />”
                    </Tip>
                  )}
                </>
              ) : (
                <>
                  {t.gaps && (
                    <Tip tone="amber" Icon={LuCircleAlert} title="Where it fell short">
                      {t.gaps.length > 0
                        ? t.gaps.map((g) => g.point).join(" ")
                        : (t.relevance ?? 0) >= 60
                          ? "Nothing obvious, you answered the question."
                          : "No missing part found. This automatic score can be wrong."}
                    </Tip>
                  )}
                  {(t.hint || (t.gaps?.length ?? 0) > 0) && (
                    <Tip tone="brand" Icon={LuArrowRight} title="Next time">
                      {[
                        ...(t.gaps ?? []).map((g) => g.tip),
                        (t.relevance ?? 0) < 60 && "Answer the question in your first sentence.",
                      ]
                        .filter(Boolean)
                        .join(" ")}{" "}
                      {t.hint}
                    </Tip>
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
          <Tip key={c} tone="amber" Icon={LuMessageCircle} title="Make it softer">
            {c}
          </Tip>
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
        <ul className="grid gap-2.5 lg:grid-cols-2">
          {pron.flaggedWords.map((w) => (
            <li
              key={w.word}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-soft"
            >
              <span className="mr-auto rounded-lg bg-sun-100 px-3 py-1 text-sm font-semibold text-sun-700">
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700"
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
        <section className="card animate-rise flex flex-col items-center gap-5 bg-gradient-to-br from-brand-50 to-white p-5 text-center sm:flex-row sm:text-left">
          {overall && <ScoreRing value={r.overall as number} max={100} size={104} stroke={10} className="text-3xl" />}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-center gap-1.5 text-xs text-ink-faint sm:justify-start">
              <LuGauge className="size-3.5" /> Overall score
            </div>
            {overall && <ScaleLine score={r.overall as number} />}
            <h2 className="mt-1 text-xl font-semibold text-ink">
              {!overall
                ? "Your results"
                : (r.overall as number) >= 70
                  ? "Nice work, that went well!"
                  : (r.overall as number) >= 50
                    ? "Good effort, you are getting there!"
                    : "Good start. Every try makes you better!"}
            </h2>
            {why.Overall && <p className="mt-1 text-xs text-ink-soft">{why.Overall}</p>}
            {res.status === "PARTIAL" && (
              <p className="mt-1 text-[11px] text-ink-faint">Some answers are not scored.</p>
            )}
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs font-medium sm:justify-start">
              {best && (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">Strongest: {best[0]}</span>
              )}
              {next && <span className="rounded-full bg-sun-100 px-3 py-1 text-sun-700">Practise next: {next[0]}</span>}
              <span className="rounded-full border border-line bg-white px-3 py-1 text-ink-soft tabular-nums">
                {r.fluency.paceWpm ?? "–"} words per minute
              </span>
            </div>
          </div>
        </section>

        <section className="card animate-rise p-5">
          <h2 className="text-[15px] font-semibold">Skill scores</h2>
          <p className="mt-0.5 text-xs text-ink-faint">0–100, averaged over your answers</p>
          {r.mock && (
            <p className="mt-2 text-xs text-amber-800">Sample scores – the assessment service is not connected.</p>
          )}
          <SkillCards
            skills={skills.map(([label, value, hint]) => ({
              label,
              value,
              hint,
              detail: (
                <>
                  {value === null && (
                    <p className="mt-2 text-[13px] text-ink-soft">
                      {label === "Politeness"
                        ? r.politeness.casual
                          ? "Not scored: relaxed wording with a friend is fine and loses no points."
                          : "Fewer than two requests in these answers, so politeness is not scored."
                        : label === "Pronunciation"
                          ? r.pronunciationNote
                          : "Not scored"}
                    </p>
                  )}
                  {label === "Politeness" && situation(r.politeness.listeners) && (
                    <p className="text-xs text-ink-faint">{situation(r.politeness.listeners)}</p>
                  )}
                  {why[label] && (
                    <Tip tone="brand" Icon={LuLightbulb} title="How to score higher">
                      {why[label]}
                    </Tip>
                  )}
                  {details[label] && <div className="space-y-2.5 text-[13px] text-ink">{details[label]}</div>}
                </>
              ),
            }))}
          />
        </section>

        {(delivery || said.length > 0) && (
          <section className="card animate-rise p-5">
            <h2 className="text-[15px] font-semibold">How you spoke</h2>
            <p className="mt-0.5 text-xs text-ink-faint">Delivery, filler words and linking words</p>
            <SkillCards skills={spoken} />
          </section>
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
