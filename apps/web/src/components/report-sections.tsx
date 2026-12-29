"use client";

import { useState } from "react";
import {
  LuBookOpen,
  LuCircleCheck,
  LuMessageSquareText,
  LuMic,
  LuPencilLine,
  LuTarget,
  LuTimer,
  LuVolume2,
  LuWind,
} from "react-icons/lu";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";
import {
  CEFR_ASPECT_TEXT,
  CEFR_ASPECTS,
  CEFR_ORDER,
  cefrMeaning,
  CRITERIA_LABELS,
  CRITERIA_ORDER,
  TOEFL_HINTS,
  TOEFL_LABELS,
} from "@/lib/level";
import type { Cefr, FeedbackPoint, Fixes, Report } from "@/lib/types";
import { LevelBadge } from "./level-badge";
import { ScoreBar, ScoreRing } from "./score-bar";
import { takeOver } from "@/lib/playback";

const stopWord = () => window.speechSynthesis.cancel();

export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  u.rate = 0.85;
  takeOver(stopWord);
  window.speechSynthesis.speak(u);
}

/* ------------------------------------------------------------------ */
/* Scores: one card, three tabs (IELTS / TOEFL / CEFR)                 */
/* ------------------------------------------------------------------ */

type Tab = "ielts" | "toefl" | "cefr";

export function ScoreTabs({ report }: { report: Report }) {
  const [tab, setTab] = useState<Tab>("ielts");
  const tabs: { id: Tab; label: string; value: string }[] = [
    { id: "ielts", label: "IELTS", value: report.ielts!.toFixed(1) },
    { id: "toefl", label: "TOEFL", value: report.toefl!.toFixed(1) },
    { id: "cefr", label: "CEFR", value: report.level ?? "—" },
  ];
  const subtitle = {
    ielts: "Band 0–9 for each IELTS speaking criterion",
    toefl: "New TOEFL iBT scale, 1–6 · Speaking only",
    cefr: "Level A1–C2 for each part of spoken English",
  }[tab];

  return (
    <section className="card animate-rise p-5 [animation-delay:160ms]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold">Your scores</h2>
          <div className="mt-0.5 text-xs text-ink-faint">{subtitle}</div>
        </div>
        <div role="tablist" className="inline-flex self-start rounded-xl bg-canvas p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition",
                tab === t.id ? "bg-white text-ink shadow-sm ring-1 ring-line" : "text-ink-soft hover:text-ink",
              )}
            >
              {t.label}
              <span className={cn("tabular-nums text-xs", tab === t.id ? "text-brand-700" : "text-ink-faint")}>
                {t.value}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div key={tab} className="animate-rise mt-4">
        {tab === "ielts" && (
          <ScoreLayout
            ring={
              <ScoreRing
                value={report.ielts!}
                max={9}
                size={96}
                stroke={7}
                label={<span className="text-xl">{report.ielts!.toFixed(1)}</span>}
              />
            }
            ringLabel="Overall band"
          >
            {CRITERIA_ORDER.map((k) => (
              <ScoreBar key={k} label={CRITERIA_LABELS[k]} value={report.criteria![k]} max={9} />
            ))}
          </ScoreLayout>
        )}

        {tab === "toefl" && (
          <ScoreLayout
            ring={
              <ScoreRing
                value={report.toefl!}
                max={6}
                size={96}
                stroke={7}
                label={<span className="text-xl">{report.toefl!.toFixed(1)}</span>}
              />
            }
            ringLabel="Speaking score"
            note="TOEFL moved to a 1–6 scale in January 2026. Each score maps to a CEFR level (3–3.5 = B1, 4–4.5 = B2, 5–5.5 = C1)."
          >
            {report.toeflDetail &&
              (Object.keys(TOEFL_LABELS) as (keyof typeof TOEFL_LABELS)[]).map((k) => (
                <ScoreBar
                  key={k}
                  label={TOEFL_LABELS[k]}
                  value={report.toeflDetail![k]}
                  max={6}
                  hint={TOEFL_HINTS[k]}
                />
              ))}
          </ScoreLayout>
        )}

        {tab === "cefr" && (
          <ScoreLayout
            ring={
              <div className="flex size-24 items-center justify-center rounded-full bg-brand-50">
                <LevelBadge level={report.level} size="lg" />
              </div>
            }
            ringLabel={report.level ? cefrMeaning(report.level) : "Level"}
            single
          >
            {report.cefrDetail &&
              CEFR_ASPECTS.map((a) => (
                <CefrRow
                  key={a.key}
                  label={a.label}
                  level={report.cefrDetail![a.key]}
                  text={CEFR_ASPECT_TEXT[a.key][report.cefrDetail![a.key]]}
                />
              ))}
          </ScoreLayout>
        )}
      </div>
      <p className="mt-4 text-[11px] text-ink-faint">Estimate — not an official IELTS, TOEFL or CEFR result.</p>
    </section>
  );
}

function ScoreLayout({
  ring,
  ringLabel,
  note,
  single,
  children,
}: {
  ring: React.ReactNode;
  ringLabel: string;
  note?: string;
  single?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-1 md:px-4">
        {ring}
        <span className="text-xs text-ink-faint">{ringLabel}</span>
      </div>
      <div>
        <div className={cn("grid gap-4", !single && "sm:grid-cols-2")}>{children}</div>
        {note && <p className="mt-3 text-xs text-ink-faint">{note}</p>}
      </div>
    </div>
  );
}

function CefrRow({ label, level, text }: { label: string; level: Cefr; text: string }) {
  const mounted = useMounted();
  const pct = ((CEFR_ORDER.indexOf(level) + 1) / CEFR_ORDER.length) * 100;
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-x-4 gap-y-1 sm:grid-cols-[110px_44px_1fr]">
      <span className="text-[13px] font-medium">{label}</span>
      <LevelBadge level={level} size="xs" className="justify-self-end sm:justify-self-start" />
      <div className="col-span-2 sm:col-span-1">
        <div className="relative h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-1000 ease-out"
            style={{ width: mounted ? `${pct}%` : 0 }}
          />
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="absolute top-0 h-full w-px bg-white" style={{ left: `${(i / 6) * 100}%` }} />
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-faint">{text}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What to fix — sits right under the "Your answer" passage            */
/* ------------------------------------------------------------------ */

export function FixList({ fixes }: { fixes: Fixes }) {
  const f = fixes.fluency;
  return (
    <div className="space-y-5">
      {fixes.pronunciation.length > 0 && (
        <FixGroup icon={LuMic} title="Pronunciation" count={fixes.pronunciation.length}>
          {fixes.pronunciation.map((p) => (
            <li key={p.word} className="rounded-xl border border-line bg-white px-3.5 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-sm font-semibold">{p.word}</span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-canvas px-2 py-0.5 text-xs">
                  <span className="text-ink-faint">sound</span>
                  <b className="font-semibold text-brand-700">{p.sound}</b>
                  <span className="text-ink-faint">you said</span>
                  <b className="font-semibold text-rose-600">{p.heard}</b>
                </span>
                <span className="text-xs text-ink-faint">
                  you: <span className="text-rose-600">{p.said}</span> · correct:{" "}
                  <span className="font-mono text-ink">/{p.ipa}/</span>
                </span>
                <button
                  onClick={() => speak(p.word)}
                  className="ml-auto inline-flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition hover:bg-brand-100"
                  aria-label={`Listen to ${p.word}`}
                >
                  <LuVolume2 className="size-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-[13px] text-ink-soft">{p.tip}</p>
            </li>
          ))}
        </FixGroup>
      )}

      {fixes.grammar.length > 0 && (
        <FixGroup icon={LuPencilLine} title="Grammar" count={fixes.grammar.length}>
          {fixes.grammar.map((g, i) => (
            <li key={i} className="rounded-xl border border-line bg-white px-3.5 py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px]">
                <span className="text-rose-600 line-through decoration-rose-300">{g.said}</span>
                <span className="text-ink-faint">→</span>
                <span className="font-medium text-emerald-700">{g.correct}</span>
              </div>
              <p className="mt-1 text-[13px] text-ink-soft">{g.why}</p>
            </li>
          ))}
        </FixGroup>
      )}

      {fixes.vocabulary.length > 0 && (
        <FixGroup icon={LuBookOpen} title="Vocabulary" count={fixes.vocabulary.length}>
          {fixes.vocabulary.map((v) => (
            <li key={v.word} className="rounded-xl border border-line bg-white px-3.5 py-3 text-[13px]">
              <span className="font-semibold">“{v.word}”</span>{" "}
              <span className="text-ink-faint">{v.count > 1 ? `used ${v.count} times` : "basic word"}</span>
              <span className="text-ink-faint"> → try </span>
              {v.better.map((b, i) => (
                <span key={b}>
                  {i > 0 && <span className="text-ink-faint">, </span>}
                  <span className="font-medium text-brand-700">{b}</span>
                </span>
              ))}
            </li>
          ))}
        </FixGroup>
      )}

      <FixGroup icon={LuWind} title="Fluency">
        <li className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            icon={LuTimer}
            label="Speed"
            value={`${f.wpm} wpm`}
            hint="Aim for 110–160"
            ok={f.wpm >= 110 && f.wpm <= 160}
          />
          <Stat label="Long pauses" value={String(f.longPauses)} hint="Over 0.7 seconds" ok={f.longPauses <= 3} />
          <Stat label="Fillers" value={String(f.fillers)} hint="um, uh, like" ok={f.fillers <= 3} />
          <Stat
            label="Linking words"
            value={String(f.linkers.length)}
            hint={f.linkers.slice(0, 3).join(", ") || "none yet"}
            ok={f.linkers.length >= 4}
          />
        </li>
      </FixGroup>
    </div>
  );
}

function FixGroup({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
        <Icon className="size-4 text-brand-600" />
        {title}
        {count !== undefined && (
          <span className="rounded-full bg-ink/[0.05] px-1.5 text-[11px] font-semibold text-ink-soft">{count}</span>
        )}
      </div>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  ok,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
  ok: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <div className="flex items-center gap-1 text-[11px] text-ink-faint">
        {Icon && <Icon className="size-3" />}
        {label}
      </div>
      <div className={cn("mt-0.5 text-sm font-semibold tabular-nums", ok ? "text-emerald-700" : "text-amber-700")}>
        {value}
      </div>
      <div className="truncate text-[11px] text-ink-faint">{hint}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback — everything put together, point by point                  */
/* ------------------------------------------------------------------ */

const POINT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Overall: LuTarget,
  "Fluency & coherence": LuWind,
  Grammar: LuPencilLine,
  Pronunciation: LuMic,
  Vocabulary: LuBookOpen,
  "Your strongest area": LuCircleCheck,
};

export function FeedbackSection({ points }: { points: FeedbackPoint[] }) {
  return (
    <section className="card animate-rise p-5">
      <div className="flex items-center gap-2">
        <LuMessageSquareText className="size-4 text-brand-600" />
        <h2 className="text-[15px] font-semibold">Feedback</h2>
      </div>
      <p className="mt-0.5 text-xs text-ink-faint">Everything above, put together</p>
      <ol className="mt-4 space-y-3">
        {points.map((p, i) => {
          const Icon = POINT_ICONS[p.title] ?? LuTarget;
          return (
            <li key={i} className="flex gap-3 rounded-xl bg-canvas px-4 py-3">
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                  p.tone === "good" ? "bg-brand-100 text-brand-700" : "bg-sun-100 text-sun-700",
                )}
              >
                <Icon className="size-3.5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold">{p.title}</h3>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{p.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
