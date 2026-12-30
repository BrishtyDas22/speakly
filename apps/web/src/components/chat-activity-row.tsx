import Link from "next/link";
import { LuChevronRight, LuMessagesSquare } from "react-icons/lu";
import { formatDate } from "@/lib/level";
import type { RoleplayChat } from "@/lib/types";

/**
 * A real Role Play session in a list (dashboard, profile). A finished one opens its feedback page (real data only),
 * which has a "View chat" button; an unfinished one goes back to its chat.
 */
export function ChatActivityRow({ chat, index = 0 }: { chat: RoleplayChat; index?: number }) {
  return (
    <Link
      href={chat.ended ? `/app/report/roleplay/${chat.id}` : `/app/roleplay?chat=${chat.id}`}
      className="group animate-rise flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:translate-x-1 hover:bg-canvas sm:gap-4"
      style={{ animationDelay: `${Math.min(index, 12) * 60}ms` }}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.05] text-ink-soft">
        <LuMessagesSquare className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium">{chat.scenario}</div>
        <div className="flex items-center gap-1.5 text-xs text-ink-faint">
          Role Play · {formatDate(chat.createdAt, true)}
          {!chat.ended && <span className="font-semibold text-amber-600">· Incomplete</span>}
        </div>
      </div>
      <span className="hidden text-xs font-medium text-ink-soft sm:block">
        {chat.ended ? "View report" : "Continue"}
      </span>
      <LuChevronRight className="size-4 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}
