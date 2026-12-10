"use client";

import { useEffect, useState } from "react";

/** Counts up from 0 to `value` once (PRD: short count-up on "+120 XP"). */
export function XpCounter({
  value,
  prefix = "",
  duration = 1100,
  decimals = 0,
}: {
  value: number;
  prefix?: string;
  duration?: number;
  decimals?: number;
}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setN(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <span className="tabular-nums">
      {prefix}
      {decimals ? n.toFixed(decimals) : Math.round(n).toLocaleString()}
    </span>
  );
}
