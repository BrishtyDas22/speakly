"use client";

import { useEffect, useState } from "react";
import type { IconType } from "react-icons";
import {
  LuBookOpen,
  LuChevronDown,
  LuHandshake,
  LuMic,
  LuSparkles,
  LuSpellCheck,
  LuSprout,
  LuStar,
  LuTarget,
  LuThumbsUp,
  LuTrendingUp,
} from "react-icons/lu";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";
import { XpCounter } from "./xp-counter";

/** What a score means, in words and colour, so colour is never the only signal. */
export function levelOf(score: number) {
  if (score >= 85)
    return { name: "Excellent", Icon: LuStar, pill: "bg-emerald-50 text-emerald-800", bar: "bg-emerald-500" };
  if (score >= 70) return { name: "Good", Icon: LuThumbsUp, pill: "bg-brand-100 text-brand-800", bar: "bg-brand-500" };
  if (score >= 50)
    return { name: "Getting there", Icon: LuTrendingUp, pill: "bg-sun-100 text-sun-700", bar: "bg-sun-500" };
  return { name: "Keep practising", Icon: LuSprout, pill: "bg-coral-100 text-rose-800", bar: "bg-coral-500" };
}

const ICONS: Record<string, IconType> = {
  Grammar: LuSpellCheck,
  Relevance: LuTarget,
  Politeness: LuHandshake,
  Pronunciation: LuMic,
  Vocabulary: LuBookOpen,
};

export interface Skill {
  label: string;
  value: number | null;
  hint?: string;
  /** Shown when the card is tapped. */
  detail: React.ReactNode;
  icon?: IconType;
  /** A count in place of a score out of 100, for things that are not scored. */
  count?: { number: number; unit: string; badge: Badge };
}

export interface Badge {
  name: string;
  Icon: IconType;
  pill: string;
}

function PanelHead({ label, value, hint, icon, count }: Omit<Skill, "detail">) {
  const Icon = icon ?? ICONS[label] ?? LuSparkles;
  const level = value === null ? null : levelOf(value);
  const pill = count?.badge.pill ?? level?.pill;
  return (
    <div className="flex items-center gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
        <Icon className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-ink">{label}</h3>
        {hint && <p className="text-xs text-ink-faint">{hint}</p>}
      </div>
      {pill && (
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", pill)}>
          {count ? `${count.number} ${count.unit}` : `${value} / 100`}
        </span>
      )}
    </div>
  );
}

// an HTML id cannot hold a space, and some labels are two words
const panelId = (label: string): string => `skill-${label.replace(/\s+/g, "-")}`;

/** One card per skill; tapping a card opens its details below, tapping it again closes them. */
export function SkillCards({ skills }: { skills: Skill[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const mounted = useMounted();
  // the details sit under all the cards, so bring them into view
  useEffect(() => {
    if (open) document.getElementById(panelId(open))?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {skills.map(({ label, value, icon, count }) => {
          const level = value === null ? null : levelOf(value);
          const badge: Badge | null = count?.badge ?? level;
          const Icon = icon ?? ICONS[label] ?? LuSparkles;
          const active = open === label;
          return (
            <button
              key={label}
              type="button"
              aria-expanded={active}
              aria-controls={panelId(label)}
              onClick={() => setOpen(active ? null : label)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-soft focus-visible:outline-2 focus-visible:outline-brand-600",
                active ? "border-brand-600 bg-brand-50 shadow-soft" : "border-line bg-white hover:border-brand-300",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    active ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <LuChevronDown
                  className={cn("size-4 text-ink-faint transition-transform duration-300", active && "rotate-180")}
                  aria-hidden
                />
              </span>
              <span className="mt-3 text-sm font-semibold text-ink">{label}</span>
              <span className="mt-0.5 font-display text-3xl font-semibold text-ink tabular-nums">
                {count ? <XpCounter value={count.number} /> : value === null ? "–" : <XpCounter value={value} />}
                {(count || value !== null) && (
                  <span className="text-xs font-medium text-ink-faint">{count ? ` ${count.unit}` : " / 100"}</span>
                )}
              </span>
              <span
                className={cn("mt-2 block h-2 w-full overflow-hidden rounded-full bg-ink/[0.07]", count && "invisible")}
                aria-hidden
              >
                {level && (
                  <span
                    className={cn("block h-full rounded-full transition-[width] duration-1000 ease-out", level.bar)}
                    style={{ width: mounted ? `${value}%` : 0 }}
                  />
                )}
              </span>
              <span
                className={cn(
                  "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  badge?.pill ?? "bg-canvas text-ink-soft",
                )}
              >
                {badge && <badge.Icon className="size-3" aria-hidden />} {badge?.name ?? "Not scored"}
              </span>
            </button>
          );
        })}
      </div>
      {!open && <p className="mt-3 text-center text-xs text-ink-faint">Tap a card to see the details.</p>}
      {/* all stay mounted, so a recording or retry inside one is not lost when another card is opened */}
      {skills.map(({ label, value, hint, detail, icon, count }) => (
        <div
          key={label}
          id={panelId(label)}
          role="region"
          aria-label={`${label} details`}
          hidden={open !== label}
          className="animate-rise mt-3 scroll-my-4 overflow-hidden rounded-2xl border border-brand-200 bg-canvas"
        >
          <PanelHead label={label} value={value} hint={hint} icon={icon} count={count} />
          <div className="space-y-3 p-4">{detail}</div>
        </div>
      ))}
    </>
  );
}
