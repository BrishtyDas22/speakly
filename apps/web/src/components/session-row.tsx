import Link from "next/link";
import { LuBookOpen, LuChevronRight, LuMessagesSquare, LuMic } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { formatDate, SESSION_LABELS } from "@/lib/level";
import type { Report, SessionType } from "@/lib/types";
import { LevelBadge } from "./level-badge";

export const SESSION_STYLE: Record<SessionType, { icon: typeof LuMic; tint: string }> = {
  speech: { icon: LuMic, tint: "bg-ink/[0.05] text-ink-soft" },
  roleplay: { icon: LuMessagesSquare, tint: "bg-ink/[0.05] text-ink-soft" },
  course: { icon: LuBookOpen, tint: "bg-ink/[0.05] text-ink-soft" },
};

export function SessionRow({ report, href, index = 0 }: { report: Report; href: string; index?: number }) {
  const s = SESSION_STYLE[report.type];
  const incomplete = report.questions.some((q) => !q.answered);
  return (
    <Link
      href={href}
      className="group animate-rise flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:translate-x-1 hover:bg-canvas sm:gap-4"
      style={{ animationDelay: `${Math.min(index, 12) * 60}ms` }}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", s.tint)}>
        <s.icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium">{report.topic}</div>
        <div className="flex items-center gap-1.5 text-xs text-ink-faint">
          {SESSION_LABELS[report.type]} · {formatDate(report.date, true)}
          {incomplete && <span className="font-semibold text-amber-600">· Incomplete</span>}
        </div>
      </div>
      <LevelBadge level={report.level} size="sm" />
      <span className="hidden w-16 text-right text-xs font-medium text-ink-soft tabular-nums sm:block">
        +{report.xp} XP
      </span>
      <LuChevronRight className="size-4 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}
