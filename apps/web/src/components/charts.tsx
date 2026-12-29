"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export interface RadarSeries {
  label: string;
  color: string;
  values: number[]; // 0–100, one per axis
}

/** RadarChart (8 skills). Supports one or two series (first vs latest). */
export function RadarChart({
  axes,
  series,
  size = 300,
  className,
}: {
  axes: string[];
  series: RadarSeries[];
  size?: number;
  className?: string;
}) {
  const padX = 92;
  const padY = 30;
  const W = size + padX * 2;
  const H = size + padY * 2;
  const cx = W / 2;
  const cy = H / 2;
  const R = size / 2 - 8;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * R * (v / 100), cy + Math.sin(a) * R * (v / 100)] as const;
  };
  const rings = [25, 50, 75, 100];
  return (
    <div className={cn("w-full", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[440px]" role="img" aria-label="Skill radar chart">
        {rings.map((r) => (
          <polygon
            key={r}
            points={axes.map((_, i) => pt(i, r).join(",")).join(" ")}
            fill={r === 100 ? "rgb(127 79 255 / 0.03)" : "none"}
            stroke="rgb(23 20 46 / 0.09)"
          />
        ))}
        {axes.map((label, i) => {
          const [x, y] = pt(i, 100);
          const [lx, ly] = pt(i, 114);
          const anchor = Math.abs(lx - cx) < 4 ? "middle" : lx > cx ? "start" : "end";
          return (
            <g key={label}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgb(23 20 46 / 0.08)" />
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-ink-soft text-[12px] font-semibold"
              >
                {label}
              </text>
            </g>
          );
        })}
        {series.map((s) => (
          <g key={s.label}>
            <polygon
              points={s.values.map((v, i) => pt(i, v).join(",")).join(" ")}
              fill={s.color}
              fillOpacity={0.16}
              stroke={s.color}
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
            {s.values.map((v, i) => {
              const [x, y] = pt(i, v);
              return <circle key={i} cx={x} cy={y} r={3.5} fill="white" stroke={s.color} strokeWidth={2} />;
            })}
          </g>
        ))}
      </svg>
      {series.length > 1 && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
          <span className="size-2.5 rounded-full" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

export interface LineSeries {
  label: string;
  color: string;
  values: number[];
}

/** ProgressLineChart: IELTS band (0–9) over time. */
export function ProgressLineChart({
  labels,
  series,
  height = 260,
  min = 0,
  max = 9,
  tickStep,
  decimals = 1,
  className,
}: {
  labels: string[];
  series: LineSeries[];
  height?: number;
  min?: number;
  max?: number;
  /** Gap between the grid lines; by default 1.5 for a wide range and 1 for a narrow one (the IELTS chart). */
  tickStep?: number;
  /** Decimals shown in the hover value. */
  decimals?: number;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = height;
  const L = 36,
    Rr = 16,
    T = 16,
    B = 30;
  const n = labels.length;
  const x = (i: number) => (n <= 1 ? L + (W - L - Rr) / 2 : L + (i * (W - L - Rr)) / (n - 1));
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const ticks: number[] = [];
  for (let t = min; t <= max; t += tickStep ?? (max - min > 5 ? 1.5 : 1)) ticks.push(t);
  const labelEvery = Math.max(1, Math.ceil(n / 8));
  const single = series.length === 1;

  return (
    <div className={cn("relative w-full", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="Progress chart"
      >
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`lg-${si}-${s.color.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={L}
              x2={W - Rr}
              y1={y(t)}
              y2={y(t)}
              stroke="rgb(23 20 46 / 0.07)"
              strokeDasharray={t === min ? undefined : "3 5"}
            />
            <text
              x={L - 10}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-ink-faint text-[11px] tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}
        {labels.map((lab, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-ink-faint text-[11px]">
              {lab}
            </text>
          ) : null,
        )}
        {series.map((s, si) => {
          const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
          return (
            <g key={s.label}>
              {single && n > 1 && (
                <path
                  d={`${d} L${x(n - 1)},${y(min)} L${x(0)},${y(min)} Z`}
                  fill={`url(#lg-${si}-${s.color.slice(1)})`}
                />
              )}
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={single ? 3 : 2.2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={hover === i ? 5.5 : single ? 4 : 3}
                  fill="white"
                  stroke={s.color}
                  strokeWidth={2.2}
                />
              ))}
            </g>
          );
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="rgb(23 20 46 / 0.15)" />}
        {labels.map((_, i) => (
          <rect
            key={i}
            x={x(i) - (W - L - Rr) / Math.max(1, n - 1) / 2}
            y={0}
            width={(W - L - Rr) / Math.max(1, n - 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-lift"
          style={{ left: `${(x(hover) / W) * 100}%` }}
        >
          <div className="mb-1 font-semibold text-white/70">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.label} className="flex items-center gap-2 whitespace-nowrap">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.label}: <b className="tabular-nums">{s.values[hover].toFixed(decimals)}</b>
            </div>
          ))}
        </div>
      )}
      {!single && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
    </div>
  );
}
