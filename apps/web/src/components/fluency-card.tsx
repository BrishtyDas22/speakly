"use client";

import {
  LuCircleCheck,
  LuGauge,
  LuLink,
  LuMessageCircle,
  LuPause,
  LuPencil,
  LuRepeat,
  LuTarget,
  LuTimer,
} from "react-icons/lu";
import type { Cefr, FluencyCoaching, FluencyDetails, FluencyMeasures } from "@/lib/types";
import { diffWords } from "@/lib/word-diff";
import { LevelBadge } from "./level-badge";
import { MarkedWords } from "./marked-words";
import { ScoreRing } from "./score-bar";

/** Seconds -> m:ss, e.g. 56 -> "0:56", 67 -> "1:07". */
function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatBand(value: number): string {
  return value.toFixed(1);
}

export function FluencyCard({
  fluency,
  coachTips,
  coachStatus,
}: {
  fluency: FluencyMeasures;
  coachTips?: FluencyCoaching["tips"];
  coachStatus?: React.ReactNode;
}) {
  const details = fluency.details;
  const band = fluency.band;
  const feedback = fluency.feedback;
  const tooShort = band.too_short;

  // CEFR and range come from the server. Old reports without feedback fall back to band +/- 0.5.
  const cefr = feedback?.cefr ?? null;
  const range: [number, number] | null = feedback?.band_range
    ? feedback.band_range
    : tooShort
      ? null
      : [Math.max(0, band.band - 0.5), Math.min(9, band.band + 0.5)];

  const strengths = feedback?.strengths ?? [];
  const weaknesses = feedback?.weaknesses ?? [];
  const tips = feedback?.tips ?? [];
  const evidenceRows = [...(feedback?.evidence ?? [])]
    .sort((a, b) => a.at - b.at)
    .slice(0, 10)
    .map((e, i) => ({ id: `${e.type}-${e.at}-${i}`, time: formatTime(e.at), text: e.text }));

  // Stat boxes
  const fillerEntries = Object.entries(fluency.fillers.counts ?? {});
  const fillerTotal = fluency.fillers.total ?? 0;
  const fillerText =
    fillerTotal === 0
      ? "none"
      : `${fillerEntries
          .slice(0, 3)
          .map(([word, count]) => `${word} ×${count}`)
          .join(", ")} (${fillerTotal} total)`;

  const pauseTotal = fluency.pauses?.total ?? 0;
  const pauseLong = fluency.pauses?.long_total ?? 0;
  const pauseText = pauseTotal === 0 ? "none" : `${pauseTotal} pause${pauseTotal !== 1 ? "s" : ""}, ${pauseLong} long`;

  const linkerStrong = fluency.linkers?.total_strong ?? 0;
  const linkerWeak = fluency.linkers?.total_weak ?? 0;
  const linkerText =
    linkerStrong > 0 || linkerWeak > 0
      ? `${linkerStrong} strong${linkerWeak > 0 ? `, ${linkerWeak} basic` : ""}`
      : "none";

  // With the exact words listed, the count-only lines would say the same thing twice.
  const otherWeaknesses = details
    ? weaknesses.filter((w) => !/long pause|^Filler|^Repeated|^Self-corr/.test(w))
    : weaknesses;
  const stats = [
    { icon: LuGauge, label: "Pace", value: `${fluency.wpm} wpm`, note: "Aim for 110–160 wpm" },
    { icon: LuTimer, label: "Pauses", value: pauseText },
    { icon: LuMessageCircle, label: "Fillers", value: fillerText },
    { icon: LuLink, label: "Linkers", value: linkerText },
  ];

  return (
    <div className="card animate-rise overflow-hidden">
      <header className="flex flex-col items-start gap-5 border-b border-line bg-brand-50 p-6 sm:flex-row sm:items-center">
        {!tooShort && (
          <ScoreRing
            value={band.band}
            max={9}
            size={96}
            stroke={8}
            label={<span className="text-2xl text-brand-700">{formatBand(band.band)}</span>}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold">Fluency level (CEFR-aligned)</h2>
            {!tooShort && cefr && <LevelBadge level={cefr as Cefr} size="sm" />}
          </div>
          {tooShort ? (
            <p className="mt-1 text-xs text-sun-700">Your answer is too short to score. Say at least 30 words.</p>
          ) : (
            <>
              {range && (
                <p className="text-xs text-ink-faint">
                  Band {formatBand(range[0])}-{formatBand(range[1])}
                </p>
              )}
              {feedback?.summary && <p className="mt-2 max-w-xl text-sm text-ink-soft">{feedback.summary}</p>}
            </>
          )}
        </div>
      </header>

      <div className="p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(({ icon: Icon, label, value, note }) => (
            <div key={label} className="rounded-xl border border-line p-3">
              <p className="flex items-center gap-1.5 text-[11px] text-ink-faint">
                <Icon className="size-3.5 text-brand-600" /> {label}
              </p>
              <p className="mt-1 text-base font-semibold tabular-nums">{value}</p>
              {note && <p className="text-[10px] text-ink-faint">{note}</p>}
            </div>
          ))}
        </div>

        {/* Too short: one tip only */}
        {tooShort && (
          <p className="mt-6 text-sm text-ink-faint">{tips[0] ?? "Answer each question with 3-4 sentences."}</p>
        )}

        {!tooShort && strengths.length > 0 && (
          <Section icon={LuCircleCheck} title="What went well">
            <ul className="flex flex-wrap gap-2">
              {strengths.map((s) => (
                <li key={s} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                  ✓ {s}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!tooShort && (
          <Section icon={LuTarget} title="What to improve">
            {details && <WhatYouDid details={details} />}
            {otherWeaknesses.length > 0 && (
              <ul className="mt-3 space-y-1 text-[13px] text-ink-soft">
                {otherWeaknesses.map((w) => (
                  <li key={w}>• {w}</li>
                ))}
              </ul>
            )}
            {!details && (
              <p className="mt-2 text-xs text-ink-faint">This is an old report. Record again to see the exact words.</p>
            )}
          </Section>
        )}

        {/* Personal tips when the coach has written them, else the rule-based ones */}
        {coachStatus && <div className="mt-6 rounded-xl bg-canvas px-4 py-3">{coachStatus}</div>}
        {coachTips && coachTips.length > 0 ? (
          <Section icon={LuPencil} title="How to improve">
            <CoachTips tips={coachTips} />
          </Section>
        ) : (
          !tooShort &&
          tips.length > 0 && (
            <Section icon={LuPencil} title="How to improve">
              <ol className="space-y-1.5 text-[13px] text-ink-soft">
                {tips.map((tip, i) => (
                  <li key={tip} className="flex gap-2">
                    <span className="font-semibold text-brand-600">{i + 1}.</span>
                    {tip}
                  </li>
                ))}
              </ol>
            </Section>
          )
        )}

        {/* Old reports have no details: keep the timeline */}
        {!tooShort && !details && evidenceRows.length > 0 && (
          <Section icon={LuTimer} title="Where it happened">
            <div className="space-y-1 text-xs text-ink-soft">
              {evidenceRows.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <span className="tabular-nums text-brand-700">{row.time}</span>
                  <span>{row.text}</span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-7">
      <h3 className="mb-3 flex items-center gap-2 text-[14px] font-semibold">
        <Icon className="size-4 text-brand-600" /> {title}
      </h3>
      {children}
    </section>
  );
}

const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** The exact words behind the counts. */
function WhatYouDid({ details }: { details: FluencyDetails }) {
  const groups = [
    {
      icon: LuRepeat,
      label: "Repeated words",
      items: details.repetitions.map((r) => ({ word: r.phrase, note: `said ${times(r.times)}` })),
    },
    {
      icon: LuMessageCircle,
      label: "Fillers",
      items: details.fillers.map((f) => ({
        word: f.word,
        note: `${times(f.times)} · at ${f.at.map(formatTime).join(", ")}`,
      })),
    },
    {
      icon: LuPause,
      label: "Long pauses",
      items: details.longPauses.map((p) => ({
        word: `${p.before} … ${p.after}`,
        note: `${p.sec}s silent at ${formatTime(p.at)}`,
      })),
    },
    {
      icon: LuPencil,
      label: "Changed your sentence",
      items: details.selfCorrections.map((c) => ({ word: c.context, note: `at ${formatTime(c.at)}` })),
    },
  ].filter((group) => group.items.length > 0);

  if (groups.length === 0) {
    return <p className="text-[13px] text-ink-soft">No repeats, fillers or long pauses. Well done.</p>;
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {groups.map(({ icon: Icon, label, items }) => (
        <div key={label} className="rounded-xl border border-line p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
            <Icon className="size-3.5 text-sun-600" /> {label}
          </p>
          <ul className="mt-2 space-y-2">
            {items.map((item, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                <span className="rounded-md bg-sun-100 px-2 py-0.5 text-[13px] font-semibold text-sun-700">
                  “{item.word}”
                </span>
                <span className="text-xs text-ink-faint">{item.note}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function CoachTips({ tips }: { tips: NonNullable<FluencyCoaching["tips"]> }) {
  return (
    <ol className="space-y-3">
      {tips.map((t, i) => {
        const diff = diffWords(t.quote, t.better || t.quote);
        return (
          <li key={i} className="flex gap-3 rounded-xl border border-line p-4">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-2 text-[13px]">
              <p className="text-ink-soft">
                <span className="mr-2 text-[11px] font-semibold text-ink-faint uppercase">You said</span>
                <MarkedWords words={diff.said} kind="removed" />
              </p>
              {t.better && (
                <p className="text-ink">
                  <span className="mr-2 text-[11px] font-semibold text-brand-700 uppercase">Try</span>
                  <MarkedWords words={diff.better} kind="added" />
                </p>
              )}
              <p className="leading-relaxed text-ink">{t.explain}</p>
              <p className="rounded-lg bg-brand-50 px-3 py-2 text-brand-800">
                <b className="font-semibold">Practice:</b> {t.practice}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
