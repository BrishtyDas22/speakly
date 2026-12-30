"use client";

import { useState } from "react";
import {
  LuArrowRight,
  LuCalendar,
  LuClipboardList,
  LuLock,
  LuMail,
  LuTrendingUp,
  LuUsers,
  LuZap,
} from "react-icons/lu";
import { ProgressLineChart } from "@/components/charts";
import { ChatActivityRow } from "@/components/chat-activity-row";
import { JobRoleSelect } from "@/components/job-role-select";
import { LevelBadge } from "@/components/level-badge";
import { SessionRow } from "@/components/session-row";
import { Avatar } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { useAuth, useCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { formatDate, formatShortDate } from "@/lib/level";
import { userApi } from "@/lib/mock/api";
import type { SessionType } from "@/lib/types";

const FILTERS: { key: SessionType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "speech", label: "Speech Analyzer" },
  { key: "roleplay", label: "Role Play" },
  { key: "course", label: "Course" },
];

export default function ProfilePage() {
  const me = useCurrentUser();
  const { data, loading, error, reload } = useQuery(() => userApi.profile(me.id), [me.id]);
  const [filter, setFilter] = useState<SessionType | "all">("all");
  const { setJobRole } = useAuth();
  const [roleError, setRoleError] = useState<string | null>(null);

  if (loading) return <PageSkeleton />;
  if (error || !data) return <ErrorState message={error ?? ""} onRetry={reload} />;

  const { user, team, first, latest, reports, chats } = data;
  const history = [...reports].reverse().filter((r) => r.ielts !== null);
  const shown = filter === "all" ? reports : reports.filter((r) => r.type === filter);
  /** Real Role Play sessions (real mode only) open their own feedback page. */
  const shownChats = filter === "all" || filter === "roleplay" ? chats : [];
  const delta = first && latest ? latest.ielts! - first.ielts! : 0;

  return (
    <div className="space-y-6">
      {/* Identity */}
      <section className="card animate-rise flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
        <Avatar name={user.name} color={user.avatarColor} size={88} className="ring-4" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{user.name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <LuMail className="size-4" /> {user.email}
            </span>
            <span className="inline-flex items-center gap-1.5" title="Set by your admin">
              <LuUsers className="size-4" /> {team?.name ?? "No team"} <LuLock className="size-3 text-ink-faint" />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <LuCalendar className="size-4" /> Joined {formatDate(user.joinedAt)}
            </span>
          </div>
          <div className="mt-3 max-w-xs">
            <JobRoleSelect
              value={me.jobRole ?? ""}
              onChange={(id) => {
                setRoleError(null);
                setJobRole(id).catch((e: Error) => setRoleError(e.message));
              }}
            />
            {roleError && <p className="mt-1 text-xs text-rose-700">{roleError}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-ink/[0.05] px-4 py-3 text-ink">
          <LuZap className="size-5 fill-current" />
          <span className="font-display text-xl font-semibold tabular-nums">{data.xp.toLocaleString()}</span>
          <span className="text-sm font-semibold">XP</span>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* First vs current level */}
        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold">Your progress</h2>
          <p className="text-sm text-ink-soft">First day vs now</p>
          {first && latest ? (
            <>
              <div className="mt-6 flex items-center justify-between gap-3">
                <LevelColumn label="First day" level={first.level} ielts={first.ielts!} date={first.date} />
                <div className="flex flex-col items-center text-ink-faint">
                  <LuArrowRight className="size-6" />
                </div>
                <LevelColumn label="Current" level={latest.level} ielts={latest.ielts!} date={latest.date} />
              </div>
              <div
                className={cn(
                  "mt-6 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold",
                  delta > 0
                    ? "bg-emerald-50 text-emerald-700"
                    : delta < 0
                      ? "bg-rose-50 text-rose-700"
                      : "bg-ink/5 text-ink-soft",
                )}
              >
                <LuTrendingUp className={cn("size-4", delta < 0 && "rotate-180")} />
                {delta > 0
                  ? `+${delta.toFixed(1)} band since your first session`
                  : delta < 0
                    ? `${delta.toFixed(1)} band since your first session`
                    : "Same band as your first session"}
              </div>
            </>
          ) : (
            <EmptyState
              icon={LuTrendingUp}
              title="No level yet"
              description="Complete a session to see your progress."
              className="py-8"
            />
          )}
        </section>

        {/* Score history */}
        <section className="card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">IELTS band over time</h2>
          <p className="text-sm text-ink-soft">Estimated band for each scored session</p>
          {history.length >= 2 ? (
            <ProgressLineChart
              className="mt-4"
              labels={history.map((r) => formatShortDate(r.date))}
              series={[{ label: "IELTS band", color: "#087c91", values: history.map((r) => r.ielts!) }]}
              min={2}
              max={9}
            />
          ) : (
            <EmptyState
              icon={LuTrendingUp}
              title="Not enough data yet"
              description="Your chart appears after two scored sessions."
              className="py-10"
            />
          )}
        </section>
      </div>

      {/* All sessions */}
      <section className="card p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">All sessions</h2>
            <p className="text-sm text-ink-soft">{reports.length + chats.length} total</p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-full bg-ink/5 p-1">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[13px] font-semibold transition",
                  filter === f.key ? "bg-white shadow-soft" : "text-ink-soft hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {shown.length + shownChats.length ? (
          <div className="-mx-3">
            {shownChats.map((c, i) => (
              <ChatActivityRow key={c.id} index={i} chat={c} />
            ))}
            {shown.map((r, i) => (
              <SessionRow key={r.id} index={i + shownChats.length} report={r} href={`/app/report/${r.id}`} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={LuClipboardList}
            title="No sessions here"
            description="Sessions of this type will show up here."
            className="py-8"
          />
        )}
      </section>
    </div>
  );
}

function LevelColumn({
  label,
  level,
  ielts,
  date,
}: {
  label: string;
  level: Parameters<typeof LevelBadge>[0]["level"];
  ielts: number;
  date: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center rounded-2xl bg-canvas p-4 text-center">
      <span className="mb-2 text-xs font-semibold tracking-wide text-ink-faint uppercase">{label}</span>
      <LevelBadge level={level} size="lg" />
      <span className="mt-2 font-display text-base font-semibold">IELTS {ielts.toFixed(1)}</span>
      <span className="text-xs text-ink-faint">{formatShortDate(date)}</span>
    </div>
  );
}
