"use client";

import Link from "next/link";
import {
  LuArrowRight,
  LuBookOpen,
  LuClipboardList,
  LuMessagesSquare,
  LuMic,
  LuTarget,
  LuTriangleAlert,
  LuZap,
} from "react-icons/lu";
import { RadarChart } from "@/components/charts";
import { LevelBadge } from "@/components/level-badge";
import { ScaleLine } from "@/components/score-card";
import { ChatActivityRow } from "@/components/chat-activity-row";
import { SessionRow } from "@/components/session-row";
import { ButtonLink, ProgressBar, Words } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { XpCounter } from "@/components/xp-counter";
import { useCurrentUser } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { cefrMeaning, nextLevelProgress, SKILL_LABELS } from "@/lib/level";
import { scaleOfLevel, SPEECH_SKILLS } from "@/lib/scoring";
import { userApi } from "@/lib/mock/api";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const user = useCurrentUser();
  const { data, loading, error, reload } = useQuery(() => userApi.dashboard(user.id), [user.id]);

  if (loading) return <PageSkeleton />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  const { latest, speech } = data;
  // Level, IELTS and TOEFL follow the latest feedback of any kind.
  const level = speech.level ?? latest?.level ?? null;
  const scale = speech.level ? scaleOfLevel(speech.level) : null;
  const progress = latest?.ielts != null ? nextLevelProgress(latest.ielts) : null;
  // Role Play chats and other sessions in one list, newest first.
  const activity = [
    ...data.recentChats.map((chat) => ({ date: chat.createdAt, chat, report: null })),
    ...data.recent.map((report) => ({ date: report.date, chat: null, report })),
  ]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 5);
  const open = data.incompleteChat ? data.incompleteChat.questions.length - data.incompleteChat.answeredCount : 0;

  return (
    <div className="space-y-5">
      <div className="animate-rise">
        <h1 className="text-xl font-semibold tracking-tight">
          <Words text={`${greeting()}, ${user.name.split(" ")[0]}`} />
        </h1>
        <p className="mt-0.5 text-[13px] text-ink-soft">
          {data.sessions
            ? "Ready for today's speaking practice?"
            : "Take your first session to find your level — it takes about 5 minutes."}
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <section className="card animate-rise relative isolate overflow-hidden p-5">
          <span className="animate-morph pointer-events-none absolute -top-10 -right-10 -z-10 size-32 bg-brand-100/70" />
          <CardLabel icon={LuTarget}>Current level</CardLabel>
          {level ? (
            <>
              <div className="mt-3 flex items-center gap-3">
                <LevelBadge level={level} size="lg" />
                <div>
                  <div className="text-base font-semibold">{cefrMeaning(level)}</div>
                  <div className="text-xs text-ink-faint">From your latest session</div>
                </div>
              </div>
              {progress && (
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs text-ink-soft">
                    <span>
                      {progress.next ? (
                        <>
                          Progress to <b className="font-semibold text-ink">{progress.next}</b>
                        </>
                      ) : (
                        "Top level reached"
                      )}
                    </span>
                    <span className="tabular-nums">{progress.pct}%</span>
                  </div>
                  <ProgressBar value={progress.pct} className="h-1.5" />
                </div>
              )}
            </>
          ) : (
            <div className="mt-3">
              <p className="text-[13px] text-ink-soft">
                No level yet. Finish one Speech Analyzer session to get your level.
              </p>
              <ButtonLink href="/app/speech" size="sm" className="mt-3">
                Find my level <LuArrowRight className="size-3.5" />
              </ButtonLink>
            </div>
          )}
        </section>

        <section className="card animate-rise p-5 [animation-delay:80ms]">
          <CardLabel icon={LuClipboardList}>Estimated score</CardLabel>
          <div className="mt-3 grid grid-cols-2 divide-x divide-line">
            <div>
              <div className="text-xs text-ink-faint">IELTS</div>
              <div className="text-2xl font-semibold tabular-nums">
                {scale?.ielts ?? (latest?.ielts != null ? <XpCounter value={latest.ielts} decimals={1} /> : "—")}
              </div>
            </div>
            <div className="pl-4">
              <div className="text-xs text-ink-faint">
                TOEFL <span className="text-ink-faint/80">(1–6)</span>
              </div>
              <div className="text-2xl font-semibold tabular-nums">
                {scale?.toefl ?? (latest?.toefl != null ? <XpCounter value={latest.toefl} decimals={1} /> : "—")}
              </div>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-ink-faint">Estimate only — not an official IELTS/TOEFL score.</p>
        </section>

        <section className="card animate-rise p-5 [animation-delay:160ms]">
          <CardLabel icon={LuZap}>Total XP</CardLabel>
          <div className="mt-3 flex items-center gap-2 text-2xl font-semibold tabular-nums">
            <LuZap className="size-5 fill-sun-400 text-sun-500 animate-wiggle" />
            <XpCounter value={data.xp} />
          </div>
          <p className="mt-1 text-xs text-ink-faint">
            {data.sessions} session{data.sessions === 1 ? "" : "s"} completed
          </p>
          <p className="mt-3 text-[11px] text-ink-faint">+20 XP per answer · +50 XP for a full session</p>
        </section>
      </div>

      {/* Incomplete Role Play reminder */}
      {data.incompleteChat && (
        <Link
          href={`/app/roleplay?chat=${data.incompleteChat.id}`}
          className="animate-rise flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 transition hover:border-amber-300"
        >
          <LuTriangleAlert className="size-4 shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 truncate text-[13px] text-amber-900">
            <b className="font-semibold">
              {open} unanswered question{open > 1 ? "s" : ""}
            </b>{" "}
            in Role Play · {data.incompleteChat.scenario}
          </p>
          <span className="text-xs font-medium text-amber-800">Review</span>
          <LuArrowRight className="size-3.5 text-amber-700" />
        </Link>
      )}

      {/* Quick start */}
      <section className="grid gap-4 sm:grid-cols-3">
        <QuickStart href="/app/speech" icon={LuMic} title="Speech Analyzer" text="Answer a topic out loud" primary />
        <QuickStart
          href="/app/roleplay"
          icon={LuMessagesSquare}
          title="Role Play"
          text="Practise a real-life conversation"
        />
        <QuickStart href="/app/courses" icon={LuBookOpen} title="My Courses" text="Lessons assigned by your admin" />
      </section>

      <section className="card p-5">
        <h2 className="text-[15px] font-semibold">Speech Analyzer score</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SPEECH_SKILLS.map((skill) => (
            <div key={skill} className="rounded-xl border border-line p-3">
              <p className="text-xs text-ink-faint">{SKILL_LABELS[skill]}</p>
              <p className="text-lg font-semibold tabular-nums">{data.speech.latest[skill] ?? "—"}</p>
            </div>
          ))}
        </div>
        <div className="mt-3">
          {data.speech.overall === null ? (
            <p className="text-[13px] text-ink-soft">Get a score in all four to see your overall score.</p>
          ) : (
            <>
              <p className="text-base font-semibold">Overall: {data.speech.overall}/100</p>
              <ScaleLine score={data.speech.overall} />
            </>
          )}
        </div>
      </section>

      {/* Recent activity + skill snapshot */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Recent activity</h2>
            {data.recent.length + data.recentChats.length > 0 && (
              <Link href="/app/profile" className="text-xs font-medium text-ink-soft hover:text-ink">
                View all
              </Link>
            )}
          </div>
          {data.recent.length + data.recentChats.length ? (
            <div className="-mx-3">
              {activity.map(({ chat, report }, i) =>
                chat ? (
                  <ChatActivityRow key={chat.id} index={i} chat={chat} />
                ) : (
                  <SessionRow key={report.id} index={i} report={report} href={`/app/report/${report.id}`} />
                ),
              )}
            </div>
          ) : (
            <EmptyState
              icon={LuClipboardList}
              title="No sessions yet"
              description="Your last 5 sessions will show up here."
              className="py-8"
            />
          )}
        </section>
        <section className="card p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold">Skill snapshot</h2>
          <p className="text-xs text-ink-faint">The latest score of each skill</p>
          {SPEECH_SKILLS.every((k) => speech.latest[k] !== undefined) ? (
            <RadarChart
              className="mt-2"
              axes={SPEECH_SKILLS.map((k) => SKILL_LABELS[k])}
              series={[{ label: "Latest", color: "#087c91", values: SPEECH_SKILLS.map((k) => speech.latest[k]!) }]}
            />
          ) : (
            <EmptyState
              icon={LuTarget}
              title="Nothing to show yet"
              description="The chart appears once all four skills have a score."
              className="py-8"
            />
          )}
        </section>
      </div>
    </div>
  );
}

function CardLabel({ icon: Icon, children }: { icon: typeof LuMic; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
      <Icon className="size-3.5 text-brand-500" />
      {children}
    </div>
  );
}

function QuickStart({
  href,
  icon: Icon,
  title,
  text,
  primary,
}: {
  href: string;
  icon: typeof LuMic;
  title: string;
  text: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "group animate-rise tilt relative flex items-center gap-3 overflow-hidden rounded-2xl bg-brand-600 p-4 text-white shadow-brand"
          : "group animate-rise card tilt flex items-center gap-3 p-4"
      }
    >
      <span
        className={
          primary
            ? "flex size-10 items-center justify-center rounded-xl bg-white/15 transition group-hover:scale-110"
            : "flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:scale-110"
        }
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className={primary ? "block truncate text-xs text-white/60" : "block truncate text-xs text-ink-faint"}>
          {text}
        </span>
      </span>
      <LuArrowRight
        className={
          primary
            ? "size-4 text-white/60 transition group-hover:translate-x-0.5"
            : "size-4 text-ink-faint transition group-hover:translate-x-0.5"
        }
      />
    </Link>
  );
}
