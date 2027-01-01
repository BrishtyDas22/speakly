"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  LuArrowLeft,
  LuBookOpen,
  LuCalendar,
  LuClipboardList,
  LuMail,
  LuMessagesSquare,
  LuTrendingUp,
  LuUsers,
  LuUserX,
  LuZap,
} from "react-icons/lu";
import { ProgressLineChart, RadarChart } from "@/components/charts";
import { LevelBadge } from "@/components/level-badge";
import { SessionRow } from "@/components/session-row";
import { Avatar, Button, ButtonLink, ProgressBar } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { useChangeTeam } from "@/components/user-actions";
import { getUserDetailAction } from "@/lib/admin-api";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { CRITERIA_LABELS, CRITERIA_ORDER, formatDate, formatShortDate, SKILL_LABELS, SKILL_ORDER } from "@/lib/level";

const CRITERIA_COLORS = ["#087c91", "#ffb547", "#17323b", "#29cfca"];

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  // Wrapped in an object so "no such user" (null) is not mistaken for "still loading".
  const { data, loading, error, reload } = useQuery(() => getUserDetailAction(id).then((detail) => ({ detail })), [id]);
  const [split, setSplit] = useState(false);
  const changeTeam = useChangeTeam(data?.detail?.teams ?? [], reload);

  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState message={error ?? ""} onRetry={reload} />;
  if (!data.detail) {
    return (
      <EmptyState
        icon={LuUserX}
        title="User not found"
        action={
          <ButtonLink href="/admin/users" variant="secondary">
            Back to Users
          </ButtonLink>
        }
      />
    );
  }

  const { user, reports, courses, roleplay } = data.detail;
  const name = user.name ?? user.email;
  const scored = reports.filter((r) => r.ielts !== null);
  // A report may carry a score without the breakdown, so each chart uses only those that have it.
  const charted = split ? scored.filter((r) => r.criteria) : scored;
  const withSkills = reports.filter((r) => r.skills);
  const first = withSkills[0];
  const last = withSkills.at(-1);
  const labels = charted.map((r) => formatShortDate(r.date));
  // Role Play has no IELTS band, so its overall score (0-100) is charted over time, oldest first.
  const rpScored = roleplay.filter((s) => s.overall !== null).reverse();
  const showRoleplay = charted.length < 2 && rpScored.length >= 2;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <LuArrowLeft className="size-4" /> All users
      </Link>

      <section className="card animate-rise flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar name={name} color={user.avatarColor} size={72} className="ring-4" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <LuMail className="size-4" /> {user.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <LuUsers className="size-4" /> {user.team?.name ?? "No team"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <LuCalendar className="size-4" />{" "}
              {user.status === "invited" || user.status === "expired" ? "Invited" : "Joined"}{" "}
              {formatDate(user.joinedAt)}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <Button size="sm" variant="secondary" onClick={() => changeTeam.open(user)}>
            Change team
          </Button>
          <div className="grid grid-cols-4 gap-2 text-center">
            <MiniStat label="Previous" value={<LevelBadge level={user.previousLevel} size="md" />} />
            <MiniStat label="Current" value={<LevelBadge level={user.level} size="md" />} />
            <MiniStat label="Sessions" value={reports.length + roleplay.length} />
            <MiniStat
              label="XP"
              value={
                <span className="inline-flex items-center gap-1 text-ink">
                  <LuZap className="size-4 fill-current" />
                  {user.xp}
                </span>
              }
            />
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="card p-6 lg:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">Progress</h2>
              <p className="text-sm text-ink-soft">
                {showRoleplay ? "Role Play overall score over time" : "IELTS band over time"}
              </p>
            </div>
            {!showRoleplay && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
                <span>Show 4 criteria</span>
                <button
                  role="switch"
                  aria-checked={split}
                  onClick={() => setSplit((s) => !s)}
                  className={cn("relative h-6 w-11 rounded-full transition", split ? "bg-brand-600" : "bg-ink/15")}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition",
                      split && "translate-x-5",
                    )}
                  />
                </button>
              </label>
            )}
          </div>
          {showRoleplay ? (
            <ProgressLineChart
              className="mt-4"
              labels={rpScored.map((s) => formatShortDate(s.date))}
              min={0}
              max={100}
              tickStep={20}
              decimals={0}
              series={[{ label: "Overall", color: "#087c91", values: rpScored.map((s) => s.overall!) }]}
            />
          ) : charted.length >= 2 ? (
            <ProgressLineChart
              className="mt-4"
              labels={labels}
              min={2}
              max={9}
              series={
                split
                  ? CRITERIA_ORDER.map((k, i) => ({
                      label: CRITERIA_LABELS[k],
                      color: CRITERIA_COLORS[i],
                      values: charted.map((r) => r.criteria![k]),
                    }))
                  : [{ label: "IELTS band", color: "#087c91", values: charted.map((r) => r.ielts!) }]
              }
            />
          ) : (
            <EmptyState
              icon={LuTrendingUp}
              title="Not enough sessions"
              description="The graph appears after two scored sessions."
              className="py-10"
            />
          )}
        </section>

        <section className="card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">8 skills</h2>
          <p className="text-sm text-ink-soft">First session vs latest session</p>
          {first?.skills && last?.skills ? (
            <RadarChart
              className="mt-2"
              axes={SKILL_ORDER.map((k) => SKILL_LABELS[k])}
              series={[
                {
                  label: `First · ${formatShortDate(first.date)}`,
                  color: "#94a3b8",
                  values: SKILL_ORDER.map((k) => first.skills![k].score),
                },
                {
                  label: `Latest · ${formatShortDate(last.date)}`,
                  color: "#087c91",
                  values: SKILL_ORDER.map((k) => last.skills![k].score),
                },
              ]}
            />
          ) : (
            <EmptyState icon={LuTrendingUp} title="No skill data yet" className="py-10" />
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="card p-5 sm:p-6 lg:col-span-3">
          <h2 className="mb-3 font-display text-lg font-semibold">Sessions</h2>
          {reports.length || roleplay.length ? (
            <div className="-mx-3 max-h-[520px] overflow-y-auto">
              {roleplay.map((s) => (
                <Link
                  key={s.id}
                  href={`/admin/users/${user.id}/roleplay/${s.id}`}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-ink/[0.03]"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <LuMessagesSquare className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{s.topic}</span>
                    <span className="block text-xs text-ink-soft">
                      Role Play · {formatShortDate(s.date)} · {s.answered}/{s.total} answers
                    </span>
                  </span>
                  <span className="text-sm font-semibold">
                    {s.overall === null ? "View report" : `${s.overall}/100`}
                  </span>
                </Link>
              ))}
              {[...reports].reverse().map((r, i) => (
                <SessionRow key={r.id} index={i} report={r} href={`/admin/users/${user.id}/reports/${r.id}`} />
              ))}
            </div>
          ) : (
            <EmptyState icon={LuClipboardList} title="No sessions yet" className="py-8" />
          )}
        </section>
        <section className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className="mb-3 font-display text-lg font-semibold">Assigned courses</h2>
          {courses.length ? (
            <div className="space-y-4">
              {courses.map((c) => (
                <div key={c.id} className="rounded-2xl bg-canvas p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <LuBookOpen className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-xs text-ink-faint">
                        {c.done} / {c.total} topics done
                      </div>
                    </div>
                  </div>
                  <ProgressBar className="mt-3" value={c.total ? (c.done / c.total) * 100 : 0} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={LuBookOpen} title="No courses assigned" className="py-8" />
          )}
        </section>
      </div>
      {changeTeam.dialogs}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-canvas px-4 py-3">
      <div className="flex h-8 items-center justify-center font-display text-lg font-semibold">{value}</div>
      <div className="text-xs font-semibold text-ink-faint">{label}</div>
    </div>
  );
}
