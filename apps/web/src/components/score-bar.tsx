"use client";

import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";
import { XpCounter } from "./xp-counter";

/** Score bar for 0–9 IELTS bands or 0–100 skill scores. */
export function ScoreBar({
  label,
  value,
  max,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: number;
  max: 6 | 9 | 100;
  hint?: React.ReactNode;
  className?: string;
}) {
  const pct = (value / max) * 100;
  const tone = "bg-brand-600";
  const mounted = useMounted();
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        <span className="text-[13px] font-semibold tabular-nums">
          <XpCounter value={value} decimals={max === 100 ? 0 : 1} />
          <span className="text-xs font-medium text-ink-faint"> / {max}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/[0.07]">
        <div
          className={cn("h-full rounded-full transition-[width] duration-1000 ease-out", tone)}
          style={{ width: mounted ? `${pct}%` : 0 }}
        />
      </div>
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}

/** Circular score (used for the overall band and the 8 skill cards). */
export function ScoreRing({
  value,
  max,
  size = 64,
  stroke = 6,
  label,
  className,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  label?: React.ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  const color = "#087c91";
  const mounted = useMounted();
  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#d9f5f5" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={mounted ? c * (1 - pct) : c}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.2, 0.7, 0.2, 1)" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display font-semibold tabular-nums">
        {label ?? <XpCounter value={value} />}
      </span>
    </div>
  );
}
