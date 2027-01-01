"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCircleAlert,
  LuInfo,
  LuLayoutGrid,
  LuMic,
  LuRefreshCw,
  LuRotateCcw,
  LuSearch,
  LuSend,
  LuSquare,
} from "react-icons/lu";
import { AnalyzingLoader } from "@/components/analyzing-loader";
import { AudioPlayer } from "@/components/audio-player";
import { JobRoleSelect } from "@/components/job-role-select";
import { MicHelp, RecDot, useRecorder, Waveform } from "@/components/mic-recorder";
import { TopicImage } from "@/components/topic-image";
import { Button, inputClass, PageHeader, Spinner } from "@/components/ui/primitives";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useAuth, useCurrentUser } from "@/lib/auth";
import { useQuery, useSearchParam } from "@/lib/hooks";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/level";
import { jobRole } from "@/lib/job-roles";
import { courseApi, COURSES_API_REAL } from "@/lib/courses-api";
import { speechApi } from "@/lib/mock/api";
import { SPEECH_CATEGORIES } from "@/lib/mock/content";
import { MIN_WORDS } from "@/lib/scoring";
import { SpeechSessionFailed } from "@/lib/speech-api";
import type { Recording, SpeechCategory } from "@/lib/types";

interface ActiveTopic {
  topic: string;
  questions: string[];
  courseName?: string;
  courseId?: string;
  topicId?: string;
  /** Set when the topic was picked in "My role". */
  roleId?: string;
  /** The questions are sentences to read aloud. */
  readAloud?: boolean;
}

/** "role": topics and targets of the learner's job role. "global": everything else, as before. */
type World = "role" | "global";
const WORLD_KEY = "speakly.speech.world";
const noSubscribe = () => () => {};
function readWorld(): World | null {
  const saved = window.localStorage.getItem(WORLD_KEY);
  return saved === "role" || saved === "global" ? saved : null;
}
/** The tabs that have topics for job roles. */
const ROLE_TABS: SpeechCategory[] = ["fluency", "grammar", "vocabulary", "pronunciation"];
/** Practice on these tabs is one take. */
const ONE_TAKE_TABS: SpeechCategory[] = ["fluency", "pronunciation"];

type Phase = "pick" | "loading" | "topic" | "analyzing" | "failed" | "loadError";

/** A course topic's title and questions. With the real courses API the browser's demo data may not have it. */
async function courseTopic(userId: string, courseId: string, topicId: string) {
  if (!COURSES_API_REAL) return speechApi.courseTopic(courseId, topicId);
  const course = await courseApi.detail(userId, courseId);
  const topic = course.lessons.flatMap((l) => l.topics).find((t) => t.id === topicId);
  if (!topic) throw new Error("This course topic could not be found.");
  return { topic: topic.title, questions: topic.questions, courseName: course.name };
}

export default function SpeechAnalyzerPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const courseId = useSearchParam("course");
  const topicId = useSearchParam("topic");

  const [phase, setPhase] = useState<Phase>("pick");
  const [active, setActive] = useState<ActiveTopic | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<SpeechCategory>("fluency");

  // Initialize tab from URL (?tab=grammar) so refresh / back button work.
  useEffect(() => {
    const urlTab = new URLSearchParams(window.location.search).get("tab") as SpeechCategory | null;
    if (urlTab && SPEECH_CATEGORIES.some((c) => c.id === urlTab)) setTab(urlTab);
  }, []);

  // Set when the API analysed the recording and failed: "Try again" then retries that session (no new upload).
  const [failedSessionId, setFailedSessionId] = useState<string | null>(null);

  const fromCourse = !!(courseId && topicId);
  // Sending a silent recording again cannot work, so the learner may record once more.
  const nothingHeard = phase === "failed" && /could(n't| not) hear any speech/i.test(error ?? "");

  // The last choice is remembered. Without one, a learner with a role starts in "My role".
  const [chosenWorld, setChosenWorld] = useState<World | null>(null);
  const savedWorld = useSyncExternalStore(noSubscribe, readWorld, () => null);
  const world: World = chosenWorld ?? savedWorld ?? (user.jobRole ? "role" : "global");
  const shownTab: SpeechCategory = world === "role" && !ROLE_TABS.includes(tab) ? "fluency" : tab;
  const roleId = world === "role" ? (user.jobRole ?? undefined) : undefined;

  const selectWorld = (next: World) => {
    setChosenWorld(next);
    window.localStorage.setItem(WORLD_KEY, next);
  };

  /** A new (or cleared) recording is a new upload, so an earlier failed session is forgotten. */
  const changeRecording = (r: Recording | null) => {
    setRecording(r);
    setFailedSessionId(null);
  };

  /** course topic → that topic; otherwise the picked one */
  const loadTopic = async (pickedId = "") => {
    setPhase("loading");
    setError(null);
    changeRecording(null);
    try {
      const t =
        courseId && topicId
          ? { ...(await courseTopic(user.id, courseId, topicId)), courseId, topicId }
          : {
              ...(await speechApi.topic(pickedId)),
              roleId,
              readAloud: pickedId.startsWith("role-") && shownTab === "pronunciation",
            };
      setActive(t);
      setPhase("topic");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load a topic.");
      setPhase("loadError");
    }
  };

  const selectTab = (id: SpeechCategory) => {
    setTab(id);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  // Opened from a course topic → skip the start screen.
  useEffect(() => {
    if (courseId && topicId) loadTopic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, topicId]);

  const submit = async () => {
    if (!active || !recording) return;
    setPhase("analyzing");
    try {
      const report = failedSessionId
        ? await speechApi.retry({ sessionId: failedSessionId, recording })
        : await speechApi.submit({
            userId: user.id,
            topic: active.topic,
            questions: active.questions,
            recording,
            courseId: active.courseId,
            topicId: active.topicId,
            // The tab decides which feedback the user gets. Course topics keep the default (fluency).
            category: fromCourse ? undefined : shownTab,
            roleId: active.roleId,
            readAloud: active.readAloud,
          });
      router.push(`/app/report/${report.id}?new=1`);
    } catch (e) {
      setFailedSessionId(e instanceof SpeechSessionFailed ? e.sessionId : null);
      setError(e instanceof Error ? e.message : "Analysis failed.");
      setPhase("failed");
    }
  };

  if (courseId === undefined) return null; // reading URL params
  if (phase === "pick" && !fromCourse)
    return (
      <TopicPicker
        onPick={(id) => loadTopic(id)}
        activeTab={shownTab}
        onTabChange={selectTab}
        world={world}
        onWorldChange={selectWorld}
      />
    );
  if (phase === "loading" || (phase === "pick" && fromCourse)) return <TopicSkeleton />;
  if (phase === "loadError")
    return <ErrorState message={error ?? ""} onRetry={() => (fromCourse ? loadTopic() : setPhase("pick"))} />;
  if (!active) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <AnalyzingLoader open={phase === "analyzing"} />

      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          {active.courseName ? (
            <Link
              href={`/app/courses/${active.courseId}`}
              className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-ink-soft hover:text-ink"
            >
              <LuArrowLeft className="size-3.5" /> {active.courseName}
            </Link>
          ) : (
            <div className="mb-1 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">
              Speech Analyzer · Topic
            </div>
          )}
          <h1 className="text-xl font-semibold tracking-tight">{active.topic}</h1>
        </div>
        {!fromCourse && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              changeRecording(null);
              setPhase("pick");
            }}
            disabled={phase === "analyzing"}
          >
            <LuLayoutGrid className="size-3.5" /> All topics
          </Button>
        )}
      </div>

      {phase === "failed" && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3">
          <LuCircleAlert className="size-4 shrink-0 text-rose-500" />
          <p className="flex-1 text-[13px] text-rose-800">
            <b className="font-semibold">Analysis failed.</b> {error} Your recording is still here.
          </p>
          <Button variant="secondary" size="sm" onClick={submit}>
            <LuRefreshCw className="size-3.5" /> Try again
          </Button>
        </div>
      )}

      {/* All questions together */}
      <section className="card animate-rise p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-semibold">{active.readAloud ? "Read these sentences aloud" : "Questions"}</h2>
          <span className="text-xs text-ink-faint">
            {active.questions.length} {active.readAloud ? "sentences" : "questions"}
          </span>
        </div>
        <ol className="space-y-2.5">
          {active.questions.map((q, i) => (
            <li key={`${active.topic}-${i}`} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-xs font-semibold text-brand-700">
                {i + 1}
              </span>
              <p className="pt-0.5 text-sm text-ink">{q}</p>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-canvas px-3 py-2.5 text-xs text-ink-soft">
          <LuInfo className="mt-px size-3.5 shrink-0" />
          {active.readAloud
            ? "Read all the sentences in one recording, at your normal speed."
            : shownTab === "pronunciation"
              ? "Answer all the questions in one recording, in order. About 10–20 seconds per question is enough."
              : `Answer all the questions in one recording, in order. Say at least ${MIN_WORDS} words (about 15 seconds per question) to get a score.`}
        </div>
      </section>

      {/* One recorder for the whole topic */}
      <section className="card animate-rise mt-4 p-5">
        <SessionRecorder
          value={recording}
          // Fluency and pronunciation practice is one take.
          canRerecord={fromCourse || !ONE_TAKE_TABS.includes(shownTab) || nothingHeard}
          onChange={(r) => {
            changeRecording(r);
            // A new recording: the old failure no longer applies.
            setError(null);
            setPhase("topic");
          }}
          disabled={phase === "analyzing"}
          hint={active.readAloud ? "Read every sentence above in one go" : "Answer every question above in one go"}
        />
      </section>

      <div className="mt-4 flex items-center justify-end gap-3">
        {!recording && <span className="text-xs text-ink-faint">Record your answer to submit</span>}
        <Button size="lg" disabled={!recording || phase === "analyzing"} onClick={submit}>
          Submit <LuSend className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

/** One big recorder for the whole session. */
function SessionRecorder({
  value,
  onChange,
  disabled,
  hint,
  canRerecord,
}: {
  value: Recording | null;
  onChange: (r: Recording) => void;
  disabled?: boolean;
  hint: string;
  canRerecord: boolean;
}) {
  const r = useRecorder(onChange);

  if (r.status === "denied" || r.status === "unsupported") return <MicHelp status={r.status} />;

  if (r.status === "recording") {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <div className="flex items-center gap-2 text-sm font-medium text-rose-600">
          <RecDot /> Recording <span className="tabular-nums">{formatClock(r.elapsed)}</span>
        </div>
        <Waveform analyser={r.analyser} color="#087c91" className="h-12 max-w-md" />
        <div className="flex gap-2">
          <Button variant="ghost" onClick={r.cancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={r.stop}>
            <LuSquare className="size-3 fill-current" /> Stop recording
          </Button>
        </div>
      </div>
    );
  }

  if (value) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 text-[13px] font-semibold">Your recording</div>
          <AudioPlayer url={value.url} durationSec={value.durationSec} />
        </div>
        {canRerecord && (
          <Button variant="secondary" onClick={r.start} disabled={disabled} loading={r.status === "requesting"}>
            {r.status !== "requesting" && <LuRotateCcw className="size-3.5" />} Re-record
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center py-3 text-center">
      <button
        onClick={r.start}
        disabled={disabled || r.status === "requesting"}
        className="group relative flex size-16 items-center justify-center rounded-full bg-brand-600 text-white shadow-brand transition hover:scale-105 hover:bg-brand-700 disabled:opacity-50"
        aria-label="Start recording"
      >
        {r.status !== "requesting" && (
          <span className="animate-pulse-ring absolute inset-0 rounded-full bg-brand-300" />
        )}
        {r.status === "requesting" ? <Spinner className="relative size-5" /> : <LuMic className="relative size-6" />}
      </button>
      <p className="mt-3 text-[13px] font-medium">
        {r.status === "requesting" ? "Waiting for microphone permission…" : "Tap to start recording"}
      </p>
      <p className="text-xs text-ink-faint">{hint}</p>
      {r.tooShort && (
        <p className="mt-2 text-xs font-medium text-amber-700">
          Too short — please answer the questions (at least a few seconds).
        </p>
      )}
    </div>
  );
}

/** Tabbed practice hub: each tab holds practice topics with 3 descriptive questions. */
function TopicPicker({
  onPick,
  activeTab,
  onTabChange,
  world,
  onWorldChange,
}: {
  onPick: (id: string) => void;
  activeTab: SpeechCategory;
  onTabChange: (id: SpeechCategory) => void;
  world: World;
  onWorldChange: (world: World) => void;
}) {
  const user = useCurrentUser();
  const { setJobRole } = useAuth();
  const [roleError, setRoleError] = useState<string | null>(null);
  const role = jobRole(user.jobRole);
  const roleId = world === "role" ? role?.id : undefined;
  const needsRole = world === "role" && !role;
  const tabs = world === "role" ? SPEECH_CATEGORIES.filter((c) => ROLE_TABS.includes(c.id)) : SPEECH_CATEGORIES;
  const { data, loading, error, reload } = useQuery(() => speechApi.topics(activeTab, roleId), [activeTab, roleId]);
  const [q, setQ] = useState("");
  const activeCategory = SPEECH_CATEGORIES.find((c) => c.id === activeTab);
  const list = (data ?? []).filter((t) =>
    (t.topic + " " + t.description).toLowerCase().includes(q.trim().toLowerCase()),
  );

  const activeIndex = tabs.findIndex((c) => c.id === activeTab);

  return (
    <div>
      <PageHeader
        eyebrow="Speech Analyzer"
        title="Choose a topic"
        subtitle="Pick a practice area and a topic, then answer in one recording."
      />

      {/* My role or Global */}
      <div className="mb-4 flex w-fit flex-wrap gap-1 rounded-full bg-ink/5 p-1">
        {(["role", "global"] as const).map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={world === w}
            onClick={() => onWorldChange(w)}
            className={cn(
              "rounded-full px-4 py-1.5 text-[13px] font-semibold transition",
              world === w ? "bg-white shadow-soft" : "text-ink-soft hover:text-ink",
            )}
          >
            {w === "global" ? "Global" : role ? `My role: ${role.label}` : "My role"}
          </button>
        ))}
      </div>

      {!role && (
        <div className="card mb-5 max-w-md p-4">
          <p className="mb-2 text-[13px] font-semibold">Choose your role to get topics for your job</p>
          <JobRoleSelect
            value=""
            onChange={(id) => {
              setRoleError(null);
              setJobRole(id).catch((e: Error) => setRoleError(e.message));
            }}
          />
          {roleError && <p className="mt-1 text-xs text-rose-700">{roleError}</p>}
        </div>
      )}

      {/* Tab bar: keyboard accessible, horizontally scrollable on mobile */}
      <nav aria-label="Practice area" className="mb-5 flex items-center gap-1 overflow-x-auto scrollbar-hide pb-1">
        {tabs.map((cat, i) => {
          const isActive = activeTab === cat.id;
          return (
            <button
              key={cat.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onTabChange(cat.id)}
              onKeyDown={(e) => {
                const last = tabs.length - 1;
                let next = activeIndex;
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  next = Math.min(activeIndex + 1, last);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  next = Math.max(activeIndex - 1, 0);
                } else if (e.key === "Home") {
                  e.preventDefault();
                  next = 0;
                } else if (e.key === "End") {
                  e.preventDefault();
                  next = last;
                } else {
                  return;
                }
                const el = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next];
                el?.focus();
                onTabChange(tabs[next].id);
              }}
              className={cn(
                "shrink-0 whitespace-nowrap px-4 py-2 rounded-lg font-medium text-[13px] transition",
                isActive
                  ? "bg-brand-50 text-brand-700 ring-1 ring-brand-600"
                  : "text-ink-soft hover:text-ink hover:bg-ink/5",
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </nav>

      {activeCategory && <p className="mb-4 text-[13px] text-ink-soft">{activeCategory.description}</p>}

      <div className="relative mb-5 max-w-sm">
        <LuSearch className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
        <input
          className={cn(inputClass, "pl-9")}
          placeholder="Search topics"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {loading && !needsRole && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !needsRole && list.length === 0 && (
        <p className="py-12 text-center text-[13px] text-ink-soft">
          No topics match “{q}” in {activeCategory?.label.toLowerCase()}.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(needsRole ? [] : list).map((t, i) => (
          <button
            key={t.id}
            onClick={() => onPick(t.id)}
            className="group card animate-rise @container p-4 text-left transition duration-300 hover:-translate-y-1 hover:border-brand-400 hover:bg-brand-50/60 hover:shadow-lift"
            style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}
          >
            {/* Narrow card: picture on top. Wide card: picture beside the text. */}
            <div className="flex h-full flex-col gap-3 @md:flex-row @md:gap-4">
              <TopicImage id={t.id} index={i} alt={t.topic} className="h-28 w-full shrink-0 @md:w-36" />
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="text-[15px] leading-snug font-semibold text-ink">{t.topic}</h3>
                <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-soft @md:line-clamp-3">
                  {t.description}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                  <span className="text-[11px] whitespace-nowrap text-ink-faint">
                    {t.count} {roleId && t.category === "pronunciation" ? "sentences to read" : "questions"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium whitespace-nowrap text-brand-600">
                    Get started <LuArrowRight className="size-3.5 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TopicSkeleton() {
  return (
    <div className="mx-auto max-w-3xl" aria-busy aria-label="Loading topic">
      <div className="mb-4 flex items-center gap-2 text-[13px] text-ink-soft">
        <Spinner className="size-4" /> Loading your topic…
      </div>
      <Skeleton className="mb-4 h-7 w-64" />
      <Skeleton className="mb-4 h-52 rounded-2xl" />
      <Skeleton className="h-36 rounded-2xl" />
    </div>
  );
}
