import { cn } from "@/lib/cn";
import { cefrMeaning } from "@/lib/level";
import type { Cefr } from "@/lib/types";

// PRD: A1–A2 grey, B1–B2 blue, C1–C2 green
const TONES: Record<string, string> = {
  A: "bg-slate-100 text-slate-700 ring-slate-300/70",
  B: "bg-sky-100 text-sky-700 ring-sky-300/70",
  C: "bg-emerald-100 text-emerald-700 ring-emerald-300/70",
};

const SIZES = {
  xs: "h-5 min-w-8 px-1.5 text-[11px] rounded-md",
  sm: "h-6 min-w-9 px-2 text-xs rounded-lg",
  md: "h-8 min-w-11 px-2.5 text-sm rounded-xl",
  lg: "h-14 min-w-16 px-3 text-xl rounded-2xl",
};

export function LevelBadge({
  level,
  size = "sm",
  showMeaning,
  className,
}: {
  level: Cefr | null;
  size?: keyof typeof SIZES;
  showMeaning?: boolean;
  className?: string;
}) {
  if (!level) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center font-semibold text-ink-faint ring-1 ring-ink/10",
          SIZES[size],
          className,
        )}
      >
        —
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center font-display font-semibold tracking-tight ring-1 ring-inset",
          TONES[level[0]],
          SIZES[size],
        )}
        title={cefrMeaning(level)}
      >
        {level}
      </span>
      {showMeaning && <span className="text-sm font-medium text-ink-soft">{cefrMeaning(level)}</span>}
    </span>
  );
}
