"use client";

import { useEffect, useRef, useState } from "react";
import {
  LuArrowRight,
  LuChevronDown,
  LuClock,
  LuGauge,
  LuLayoutDashboard,
  LuRotateCcw,
  LuSparkles,
  LuTriangleAlert,
  LuVolume2,
  LuX,
  LuZap,
} from "react-icons/lu";
import { cn } from "@/lib/cn";
import {
  cefrMeaning,
  formatDate,
  formatDuration,
  SESSION_LABELS,
  SKILL_HINTS,
  SKILL_LABELS,
  SKILL_ORDER,
} from "@/lib/level";
import { MIN_WORDS, reportScore } from "@/lib/scoring";
import type { Fixes, QuestionResult, Report, TimedWord, Token } from "@/lib/types";
import { FluencyReport } from "./fluency-coaching";
import { AudioPlayer, type AudioPlayerHandle } from "./audio-player";
import { DownloadAudio, fileSlug } from "./download-audio";
import { FeedbackSection, FixList, ScoreTabs, speak } from "./report-sections";
import { LevelBadge } from "./level-badge";
import { ScoreCard } from "./score-card";
import { ScoreBar } from "./score-bar";
import { GrammarReport } from "./grammar-report";
import { VocabularyReport } from "./vocabulary-report";
import { TimedTranscript } from "./timed-transcript";
import { Button, Chip } from "./ui/primitives";
import { XpCounter } from "./xp-counter";
import { PronunciationCard, type PronunciationResult } from "./pronunciation-card";
import { RoleTargetCard } from "./role-target-card";

/**
 * <FeedbackReport /> — same layout in Speech Analyzer, Role Play, Course and
 * the admin's read-only view. Role Play adds sample answers + incomplete flags.
 */
export function FeedbackReport({
  report,
  readOnly,
  onTryAgain,
  onBack,
}: {
  report: Report;
  readOnly?: boolean;
  onTryAgain?: () => void;
  onBack?: () => void;
}) {
  const unanswered = report.questions.filter((q) => !q.answered).length;
  // "My role" pronunciation is read aloud: its "questions" are sentences.
  const readAloud = report.category === "pronunciation" && !!report.roleTarget;
  const hasScores = report.ielts !== null && report.criteria && report.skills;
  const isRolePlay = report.type === "roleplay";
  const scored = report.type === "roleplay" ? null : reportScore(report);
  /** Real transcript: the report shows only what we actually know. */
  const hasTranscript = !!report.timedWords && report.timedWords.length > 0;

  return (
    <article className="space-y-5">
      {/* 1. Header */}
      <header className="card animate-rise flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
            <span className="font-medium text-ink-soft">{SESSION_LABELS[report.type]}</span>·
            <span>{formatDate(report.date, true)}</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{report.topic}</h1>
          <p className="mt-0.5 text-[13px] text-ink-soft">
            {hasTranscript ? "Transcript" : "Feedback report"} · {report.questions.length}{" "}
            {readAloud ? "sentences" : "questions"}
          </p>
        </div>
        {report.level && (
          <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2">
            <LevelBadge level={report.level} size="md" />
            <div className="leading-tight">
              <div className="text-[11px] text-ink-faint">Session level</div>
              <div className="text-[13px] font-semibold">{cefrMeaning(report.level)}</div>
            </div>
          </div>
        )}
      </header>

      {isRolePlay && unanswered > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3">
          <LuTriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div className="text-[13px]">
            <p className="font-semibold text-amber-900">
              {unanswered} question{unanswered > 1 ? "s are" : " is"} not complete yet
            </p>
            <p className="text-amber-800/90">
              {hasScores
                ? "Scores are based only on the questions you answered. Check the sample answers below for the rest."
                : "You didn't answer any questions, so there are no scores this time. Review the sample answers and try again."}
            </p>
          </div>
        </div>
      )}

      {/* 2. Summary row */}
      <section className="card animate-rise grid grid-cols-2 divide-line [animation-delay:80ms] lg:grid-cols-4 lg:divide-x">
        <Summary icon={LuClock} label="Total time">
          {formatDuration(report.durationSec)}
        </Summary>
        {!hasTranscript && (
          <>
            <Summary icon={LuZap} label="XP earned">
              <span className="inline-flex items-center rounded-md bg-sun-100 px-1.5 text-sun-700">
                <XpCounter value={report.xp} prefix="+" />
              </span>
            </Summary>
            <Summary icon={LuSparkles} label="Level">
              <LevelBadge level={report.level} size="sm" />
            </Summary>
            <Summary icon={LuGauge} label="Estimated score" note="Estimate — not an official IELTS/TOEFL score">
              {hasScores ? (
                <span>
                  IELTS {report.ielts!.toFixed(1)} <span className="text-ink-faint">·</span> TOEFL{" "}
                  {report.toefl!.toFixed(1)}
                </span>
              ) : (
                "—"
              )}
            </Summary>
          </>
        )}
      </section>

      {hasScores && (
        <>
          {/* 3. Scores: IELTS / TOEFL / CEFR */}
          <ScoreTabs report={report} />

          {/* 4. Eight skill scores */}
          <section className="card animate-rise p-5 [animation-delay:240ms]">
            <SectionTitle title="Skill scores" subtitle="0–100, with the main reason for each score" />
            <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {SKILL_ORDER.map((k) => {
                const s = report.skills![k];
                return (
                  <ScoreBar
                    key={k}
                    max={100}
                    value={s.score}
                    label={
                      <>
                        {SKILL_LABELS[k]}
                        {SKILL_HINTS[k] && <span className="font-normal text-ink-faint"> ({SKILL_HINTS[k]})</span>}
                      </>
                    }
                    hint={s.reason}
                  />
                );
              })}
            </div>
          </section>
        </>
      )}

      {scored ? (
        <ScoreCard title={SKILL_LABELS[scored.skill]} score={scored.score} why={scored.why} />
      ) : (
        (report.grammar || report.vocabulary || report.fluency) && (
          <p className="card p-4 text-[13px] text-ink-soft">
            {report.vocabulary && !report.vocabulary.aiChecked
              ? "No score this time: the AI model could not be reached."
              : `No score: say at least ${MIN_WORDS} words to get one.`}
          </p>
        )
      )}

      {/* 5. Question-wise detail */}
      {report.vocabulary ? (
        <VocabularyReport vocabulary={report.vocabulary} audio={report.audio} practise={!readOnly} />
      ) : report.grammar ? (
        <GrammarReport grammar={report.grammar} audio={report.audio} practise={!readOnly} />
      ) : hasTranscript ? (
        <TranscriptReport
          questions={report.questions}
          heading={readAloud ? "Sentences you read" : "Questions"}
          words={report.timedWords!}
          audio={report.audio}
          downloadName={`speakly-${fileSlug(report.topic)}-${report.date.slice(0, 10)}`}
        />
      ) : (
        <section>
          <SectionTitle
            title={report.audio ? "Your full answer" : "Question by question"}
            subtitle={
              <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <span className="underline decoration-rose-400 decoration-wavy underline-offset-4">word</span>{" "}
                  pronunciation
                </span>
                <span>
                  <span className="rounded bg-amber-100 px-1">phrase</span> grammar
                </span>
                <span>Click a highlighted word for details</span>
              </span>
            }
          />
          {report.audio && report.audio.durationSec > 0 && (
            <div className="card mt-3 flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="text-[13px] font-medium text-ink-soft">Your recording</span>
              <AudioPlayer url={report.audio.url} durationSec={report.audio.durationSec} seekable />
              <span className="text-xs text-ink-faint">One recording for all questions</span>
            </div>
          )}
          {report.audio ? (
            <FullAnswer questions={report.questions} fixes={report.fixes ?? null} />
          ) : (
            <div className="mt-3 space-y-2">
              {report.questions.map((q, i) => (
                <QuestionCard
                  key={i}
                  index={i}
                  q={q}
                  showSample={isRolePlay}
                  showAudio={!report.audio}
                  defaultOpen={i === 0}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <RoleTargetCard report={report} />

      {/* 6. Fluency card (shown when transcript exists) */}
      {/* 6. One card per tab: a tab only ever shows its own feedback */}
      {report.fluency && (!report.category || report.category === "fluency") && (
        <FluencyReport report={report} readOnly={readOnly} />
      )}
      {report.pronunciation && report.category === "pronunciation" && (
        <PronunciationCard
          result={report.pronunciation as unknown as PronunciationResult}
          audioUrl={report.audio?.url}
          practise={!readOnly}
        />
      )}

      {/* 6. Feedback (single recording) or tips (Role Play) */}
      {!hasTranscript &&
        !report.grammar &&
        !report.vocabulary &&
        (report.fixes && report.feedback && report.feedback.length > 0 ? (
          <FeedbackSection points={report.feedback} />
        ) : (
          <section className="card p-5">
            <SectionTitle title="What to improve" subtitle="Most important first" />
            <ol className="mt-3 space-y-2.5">
              {report.tips.map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                      i === 0 ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700",
                    )}
                  >
                    {i + 1}
                  </span>
                  <p className="text-[13px] text-ink">{t}</p>
                </li>
              ))}
            </ol>
          </section>
        ))}

      {/* 7. Actions */}
      {!readOnly && (
        <div className="flex flex-col gap-2 pb-4 sm:flex-row sm:justify-center">
          <Button onClick={onTryAgain}>
            <LuRotateCcw className="size-3.5" /> Try again
          </Button>
          <Button variant="secondary" onClick={onBack}>
            <LuLayoutDashboard className="size-3.5" /> Back to Dashboard
          </Button>
        </div>
      )}
    </article>
  );
}

function Summary({
  icon: Icon,
  label,
  note,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-4">
      <div className="flex items-center gap-1.5 text-xs text-ink-faint">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-1.5 text-base font-semibold tabular-nums">{children}</div>
      {note && <div className="mt-1 text-[11px] leading-snug text-ink-faint">{note}</div>}
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {subtitle && <div className="mt-0.5 text-xs text-ink-faint">{subtitle}</div>}
    </div>
  );
}

/** Single-recording sessions: one transcript for the whole answer, questions listed only for reference. */
function FullAnswer({ questions, fixes }: { questions: QuestionResult[]; fixes: Fixes | null }) {
  const tokens: Token[] = [];
  for (const q of questions) {
    if (!q.answered || q.transcript.length === 0) continue;
    if (tokens.length) tokens.push({ text: " " });
    tokens.push(...q.transcript);
  }
  const issues = tokens.filter((t) => t.kind).length;
  return (
    <div className="card mt-3 overflow-visible">
      <div className="border-b border-line px-4 py-3">
        <div className="mb-1.5 text-[11px] font-medium tracking-wide text-ink-faint uppercase">Questions</div>
        <ol className="space-y-1">
          {questions.map((q, i) => (
            <li key={i} className="flex gap-2 text-[13px] text-ink-soft">
              <span className="w-4 shrink-0 text-ink-faint tabular-nums">{i + 1}.</span>
              <span>{q.question}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="px-4 pt-3 pb-4">
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">Your answer</span>
          {tokens.length > 0 && (issues > 0 ? <Chip>{issues} to fix</Chip> : <Chip tone="green">Good</Chip>)}
        </div>
        {tokens.length > 0 ? (
          <Transcript tokens={tokens} />
        ) : (
          <p className="text-[13px] text-amber-800">We couldn&apos;t hear an answer in your recording.</p>
        )}
      </div>
      {fixes && tokens.length > 0 && (
        <div className="border-t border-line bg-canvas/60 px-4 pt-4 pb-5">
          <div className="mb-3">
            <h3 className="text-[13px] font-semibold">What to fix</h3>
            <p className="text-xs text-ink-faint">Taken from your answer above — the most important first</p>
          </div>
          <FixList fixes={fixes} />
        </div>
      )}
    </div>
  );
}

/** Real transcript: the questions, the recording and the timed transcript. */
function TranscriptReport({
  questions,
  heading,
  words,
  audio,
  downloadName,
}: {
  questions: QuestionResult[];
  heading: string;
  words: TimedWord[];
  audio: { url: string | null; durationSec: number } | null | undefined;
  /** File name of the downloaded recording, without the extension. */
  downloadName: string;
}) {
  const durationSec = audio?.durationSec ?? (words.length ? words[words.length - 1].end : 0);
  const player = useRef<AudioPlayerHandle>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  return (
    <section>
      <SectionTitle title="Your transcript" subtitle="Every line shows when you said it" />
      <div className="card mt-3 overflow-visible">
        <div className="border-b border-line px-4 py-3">
          <div className="mb-1.5 text-[11px] font-medium tracking-wide text-ink-faint uppercase">{heading}</div>
          <ol className="space-y-1">
            {questions.map((q, i) => (
              <li key={i} className="flex gap-2 text-[13px] text-ink-soft">
                <span className="w-4 shrink-0 text-ink-faint tabular-nums">{i + 1}.</span>
                <span>{q.question}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="px-4 pt-3 pb-4">
          <div className="mb-2 text-[11px] font-medium tracking-wide text-ink-faint uppercase">Your recording</div>
          <div className="flex flex-wrap items-center gap-3">
            <AudioPlayer
              ref={player}
              url={audio?.url ?? null}
              durationSec={durationSec}
              seekable
              onTimeChange={setCurrentTime}
              onPlayingChange={setPlaying}
            />
            {audio?.url && <DownloadAudio url={audio.url} name={downloadName} />}
          </div>
          {audio?.url && <p className="mt-1.5 text-xs text-ink-faint">Click a line below to hear it.</p>}
          <div className="mt-4 mb-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">Your answer</div>
          <TimedTranscript
            words={words}
            currentTime={currentTime}
            playing={playing}
            onPlayFrom={audio?.url ? (seconds) => player.current?.playFrom(seconds) : undefined}
            onPause={() => player.current?.pause()}
          />
        </div>
      </div>
    </section>
  );
}

function QuestionCard({
  q,
  index,
  showSample,
  showAudio,
  defaultOpen,
}: {
  q: QuestionResult;
  index: number;
  showSample: boolean;
  showAudio: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const issues = q.transcript.filter((t) => t.kind).length;
  return (
    <div className={cn("card overflow-visible", !q.answered && "border-amber-200")}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-xs font-semibold text-brand-700">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1 text-[13px] font-medium">{q.question}</span>
        {q.answered ? (
          issues > 0 ? (
            <Chip>{issues} to fix</Chip>
          ) : (
            <Chip tone="green">Good</Chip>
          )
        ) : (
          <Chip tone="amber">Incomplete</Chip>
        )}
        <LuChevronDown className={cn("size-4 shrink-0 text-ink-faint transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 pt-3 pb-4">
          {q.answered ? (
            <>
              {showAudio && <AudioPlayer url={q.audioUrl} durationSec={q.durationSec} />}
              <div>
                <div className="mb-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">Your answer</div>
                <Transcript tokens={q.transcript} />
              </div>
            </>
          ) : (
            <p className="text-[13px] text-amber-800">You didn&apos;t answer this question.</p>
          )}
          {showSample && q.sampleAnswer && (
            <div className="rounded-lg bg-canvas px-3.5 py-3">
              <div className="mb-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">
                AI sample answer
              </div>
              <p className="text-[13px] leading-relaxed text-ink">{q.sampleAnswer}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Transcript({ tokens }: { tokens: Token[] }) {
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (active === null) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [active]);

  return (
    <p ref={ref} className="text-sm leading-[1.9] text-ink">
      {tokens.map((t, i) => {
        if (!t.kind) return <span key={i}>{t.text}</span>;
        const isOpen = active === i;
        return (
          <span key={i} className="relative inline">
            {t.kind === "pron" ? (
              <button
                onClick={() => setActive(isOpen ? null : i)}
                className="cursor-pointer underline decoration-rose-400 decoration-wavy underline-offset-[5px] hover:text-rose-700"
              >
                {t.text}
              </button>
            ) : (
              <>
                <button
                  onClick={() => setActive(isOpen ? null : i)}
                  className="cursor-pointer rounded bg-amber-100 px-1 hover:bg-amber-200/70"
                >
                  {t.text}
                </button>
                <span className="mx-1 inline-flex items-center gap-1 text-[13px] text-emerald-700">
                  <LuArrowRight className="size-3" />
                  {t.correction}
                </span>
              </>
            )}
            {isOpen && <WordPopup token={t} onClose={() => setActive(null)} />}
          </span>
        );
      })}
    </p>
  );
}

function WordPopup({ token, onClose }: { token: Token; onClose: () => void }) {
  return (
    <span className="animate-rise absolute top-full left-0 z-30 mt-1 block w-64 rounded-xl bg-white p-3.5 text-left leading-normal shadow-lift ring-1 ring-ink/10">
      <button
        onClick={onClose}
        className="absolute top-2 right-2 rounded-md p-1 text-ink-faint hover:bg-ink/5"
        aria-label="Close"
      >
        <LuX className="size-3.5" />
      </button>
      {token.kind === "pron" ? (
        <>
          <span className="block text-base font-semibold">{token.text}</span>
          <span className="block font-mono text-[13px] text-ink-soft">/{token.ipa}/</span>
          <span className="mt-2.5 block text-[11px] text-ink-faint">You said</span>
          <span className="block text-[13px] text-rose-600">“{token.said}”</span>
          <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => speak(token.text)}>
            <LuVolume2 className="size-3.5" /> Hear correct pronunciation
          </Button>
        </>
      ) : (
        <>
          <span className="block text-[11px] text-ink-faint">Grammar</span>
          <span className="block text-[13px] text-ink-soft line-through decoration-rose-400">{token.text}</span>
          <span className="mt-2 block text-[11px] text-ink-faint">Correct</span>
          <span className="block text-[13px] font-semibold text-emerald-700">{token.correction}</span>
          <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => speak(token.correction ?? "")}>
            <LuVolume2 className="size-3.5" /> Listen
          </Button>
        </>
      )}
    </span>
  );
}
