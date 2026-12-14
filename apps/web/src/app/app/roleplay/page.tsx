"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LuArrowRight,
  LuDices,
  LuFlag,
  LuMessageSquarePlus,
  LuMic,
  LuPencilLine,
  LuPlane,
  LuBriefcase,
  LuSquare,
  LuUtensils,
  LuX,
} from "react-icons/lu";
import { AnalyzingLoader } from "@/components/analyzing-loader";
import { Confetti } from "@/components/confetti";
import { AudioPlayer } from "@/components/audio-player";
import { AiBubble, ChatLayout, TypingIndicator, UserBubble } from "@/components/chat-layout";
import { AssessmentPanel } from "@/components/assessment-panel";
import { FeedbackReport } from "@/components/feedback-report";
import { MicHelp, RecDot, useRecorder, Waveform } from "@/components/mic-recorder";
import { ConfirmDialog } from "@/components/ui/modal";
import { Button, Chip, Spinner } from "@/components/ui/primitives";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useQuery, useSearchParam } from "@/lib/hooks";
import { formatClock, formatShortDate } from "@/lib/level";
import { roleplayApi, userApi } from "@/lib/mock/api";
import { ROLEPLAY_REAL } from "@/lib/roleplay-api";
import type { Recording, Report, RoleplayChat } from "@/lib/types";

const EXAMPLES = [
  { label: "Job interview", text: "Job interview for a software engineer", icon: LuBriefcase },
  { label: "Restaurant order", text: "Ordering at a restaurant", icon: LuUtensils },
  { label: "Airport check-in", text: "Airport check-in", icon: LuPlane },
];

export default function RolePlayPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const toast = useToast();
  const chats = useQuery(() => roleplayApi.list(user.id), [user.id]);
  const chatParam = useSearchParam("chat");

  const [activeId, setActiveId] = useState<string | null>(null);
  const [chat, setChat] = useState<RoleplayChat | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const reportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatParam) setActiveId(chatParam);
  }, [chatParam]);

  const loadChat = async (id: string) => {
    setChatLoading(true);
    setChatError(null);
    setReport(null);
    try {
      const c = await roleplayApi.get(id);
      setChat(c);
      if (c.reportId) setReport(await userApi.report(c.reportId, user.id));
    } catch (e) {
      setChatError(e instanceof Error ? e.message : "Couldn't open this chat.");
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    if (activeId) loadChat(activeId);
    else {
      setChat(null);
      setReport(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const open = (id: string | null) => {
    setActiveId(id);
    window.history.replaceState(null, "", id ? `/app/roleplay?chat=${id}` : "/app/roleplay");
  };

  const start = async (input: { kind: "custom"; text: string } | { kind: "surprise" }) => {
    const c = await roleplayApi.create(user.id, input);
    chats.reload();
    setChat(c);
    open(c.id);
  };

  /** End a chat → analyzing loader → report below the chat. */
  const runEnd = async (c: RoleplayChat) => {
    setAnalyzing(true);
    try {
      const r = await roleplayApi.end(c.id);
      setChat(await roleplayApi.get(c.id));
      setReport(r);
      setCelebrate((n) => n + 1);
      chats.reload();
      setTimeout(() => {
        const el = reportRef.current;
        el?.closest("[data-chat-scroller]")?.scrollTo({ top: el.offsetTop - 16, behavior: "smooth" });
      }, 150);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Analysis failed. Please try again.", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const endChat = () => {
    setConfirmEnd(false);
    if (chat) runEnd(chat);
  };

  const sendAnswer = async (rec: Recording) => {
    if (!chat) return;
    const optimistic: RoleplayChat = {
      ...chat,
      messages: [
        ...chat.messages,
        { id: "pending", from: "user", audioUrl: rec.url, durationSec: rec.durationSec, transcript: "Transcribing…" },
      ],
    };
    setChat(optimistic);
    setTyping(true);
    try {
      const updated = await roleplayApi.answer(chat.id, rec);
      setChat(updated);
      chats.reload();
      setTyping(false);
      // The chat ends automatically once every question is answered.
      if (updated.answeredCount === updated.questions.length) await runEnd(updated);
    } catch (e) {
      setChat(chat);
      toast(e instanceof Error ? e.message : "Couldn't send your answer.", "error");
    } finally {
      setTyping(false);
    }
  };

  const unanswered = chat ? chat.questions.length - chat.answeredCount : 0;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="p-4">
        <Button className="w-full" onClick={() => open(null)} data-close-drawer>
          <LuMessageSquarePlus className="size-4" /> New chat
        </Button>
      </div>
      <div className="px-4 pb-2 text-xs font-semibold tracking-wider text-ink-faint uppercase">Your chats</div>
      <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {chats.loading &&
          !chats.data &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="mx-2 h-14" />)}
        {chats.error && <ErrorState message={chats.error} onRetry={chats.reload} className="py-6" />}
        {chats.data?.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-ink-faint">No chats yet — start one!</p>
        )}
        {chats.data?.map((c) => {
          const incomplete = c.answeredCount < c.questions.length;
          return (
            <button
              key={c.id}
              data-close-drawer
              onClick={() => open(c.id)}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition",
                activeId === c.id ? "bg-white shadow-soft ring-1 ring-ink/5" : "hover:bg-white/60",
              )}
            >
              <span
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", incomplete ? "bg-amber-400" : "bg-emerald-500")}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{c.scenario}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-faint">
                  {formatShortDate(c.createdAt)} · {c.answeredCount}/{c.questions.length}
                  {incomplete && (
                    <span className="rounded-full bg-amber-100 px-1.5 font-semibold text-amber-700">Incomplete</span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // ---------- start screen ----------
  if (!activeId) {
    return (
      <ChatLayout sidebar={sidebar} header={<h1 className="font-display text-base font-semibold">New role play</h1>}>
        <StartScreen onStart={start} />
      </ChatLayout>
    );
  }

  const answeringIndex = chat ? Math.min(chat.answeredCount, chat.questions.length - 1) : 0;

  return (
    <>
      <AnalyzingLoader open={analyzing} />
      <Confetti key={celebrate} fire={celebrate > 0} />
      <ConfirmDialog
        open={confirmEnd}
        title="End this chat?"
        message={`You still have ${unanswered} unanswered question${unanswered > 1 ? "s" : ""}. You'll get sample answers for all of them, but scores only count what you answered.`}
        confirmLabel="End chat"
        onConfirm={endChat}
        onCancel={() => setConfirmEnd(false)}
      />
      <ChatLayout
        sidebar={sidebar}
        scrollKey={`${chat?.messages.length}-${typing}`}
        header={
          chat ? (
            <>
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-display text-base font-semibold">{chat.scenario}</h1>
                <div className="mt-0.5 flex items-center gap-2">
                  {chat.ended ? (
                    <Chip tone={unanswered ? "amber" : "green"}>
                      {unanswered ? `Ended · ${unanswered} incomplete` : "Completed"}
                    </Chip>
                  ) : (
                    <>
                      <span className="text-[13px] font-semibold text-ink-soft">
                        Question {answeringIndex + 1} / {chat.questions.length}
                      </span>
                      <span className="flex gap-1">
                        {chat.questions.map((_, i) => (
                          <span
                            key={i}
                            className={cn(
                              "h-1.5 w-5 rounded-full",
                              i < chat.answeredCount
                                ? "bg-brand-600"
                                : i === chat.answeredCount
                                  ? "bg-brand-300"
                                  : "bg-ink/10",
                            )}
                          />
                        ))}
                      </span>
                    </>
                  )}
                </div>
              </div>
              {!chat.ended && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => (unanswered ? setConfirmEnd(true) : endChat())}
                  disabled={typing}
                >
                  <LuFlag className="size-3.5" /> End chat
                </Button>
              )}
            </>
          ) : (
            <Skeleton className="h-6 w-56" />
          )
        }
        input={
          chat && !chat.ended ? (
            <RecorderBar disabled={typing || analyzing} onSend={sendAnswer} />
          ) : chat?.ended ? (
            <div className="flex items-center justify-center gap-3 py-1 text-sm text-ink-soft">
              This chat has ended.
              <Button size="sm" onClick={() => open(null)}>
                <LuMessageSquarePlus className="size-4" /> New chat
              </Button>
            </div>
          ) : undefined
        }
      >
        {chatLoading && (
          <div className="space-y-4">
            <Skeleton className="h-16 w-2/3" />
            <Skeleton className="ml-auto h-16 w-1/2" />
            <Skeleton className="h-16 w-3/5" />
          </div>
        )}
        {chatError && <ErrorState message={chatError} onRetry={() => activeId && loadChat(activeId)} />}
        {chat && !chatLoading && (
          <div className="mx-auto max-w-3xl space-y-5">
            {chat.messages.map((m) =>
              m.from === "ai" ? (
                <AiBubble key={m.id}>
                  {m.text}
                  {m.debug && process.env.NODE_ENV !== "production" && (
                    <span className="mt-1.5 block text-[11px] leading-snug whitespace-pre-line text-ink-faint">
                      {m.debug}
                    </span>
                  )}
                </AiBubble>
              ) : (
                <UserBubble key={m.id}>
                  <AudioPlayer url={m.audioUrl} durationSec={m.durationSec ?? 0} tone="onBrand" className="-mx-1" />
                  <p
                    className={cn(
                      "mt-2 max-w-sm text-[13px] leading-snug text-white/80",
                      m.id === "pending" && "italic",
                    )}
                  >
                    {m.transcript}
                  </p>
                </UserBubble>
              ),
            )}
            {typing && <TypingIndicator />}
            {chat.ended && ROLEPLAY_REAL && <AssessmentPanel chatId={chat.id} />}
            {report && (
              <div ref={reportRef} className="scroll-mt-4 pt-6">
                <div className="mb-6 flex items-center gap-3 text-sm font-semibold text-ink-faint">
                  <span className="h-px flex-1 bg-line" /> Feedback report <span className="h-px flex-1 bg-line" />
                </div>
                <FeedbackReport report={report} onTryAgain={() => open(null)} onBack={() => router.push("/app")} />
              </div>
            )}
            {chat.ended && !report && !chatLoading && <Skeleton className="h-40" />}
          </div>
        )}
      </ChatLayout>
    </>
  );
}

function StartScreen({
  onStart,
}: {
  onStart: (i: { kind: "custom"; text: string } | { kind: "surprise" }) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"custom" | "surprise" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const go = async (input: { kind: "custom"; text: string } | { kind: "surprise" }) => {
    setBusy(input.kind);
    setError(null);
    try {
      await onStart(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the chat.");
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-4">
      <div className="animate-rise mb-8 text-center">
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-2xl">Practise a real conversation</h2>
        <p className="mt-2 text-ink-soft">
          AI plays the other person. You answer out loud — feedback comes at the end.
        </p>
      </div>
      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">{error}</p>
      )}
      <div className="grid gap-4 md:grid-cols-5">
        <div className="card animate-rise flex flex-col p-5 md:col-span-3">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <LuPencilLine className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold">Create my own</h3>
              <p className="text-[13px] text-ink-soft">Describe the situation you want to practise</p>
            </div>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="e.g. Job interview for a software engineer"
            className="w-full resize-none rounded-xl border border-ink/10 bg-canvas/50 p-3.5 text-sm placeholder:text-ink-faint focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                onClick={() => setText(ex.text)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 transition",
                  text === ex.text
                    ? "bg-brand-600 text-white ring-brand-600"
                    : "bg-white text-ink-soft ring-ink/10 hover:ring-brand-300",
                )}
              >
                <ex.icon className="size-3.5" /> {ex.label}
              </button>
            ))}
          </div>
          <Button
            className="mt-5 self-end"
            disabled={!text.trim() || busy !== null}
            loading={busy === "custom"}
            onClick={() => go({ kind: "custom", text })}
          >
            Start chat <LuArrowRight className="size-4" />
          </Button>
        </div>
        <button
          onClick={() => go({ kind: "surprise" })}
          disabled={busy !== null}
          className="card card-hover group animate-rise relative flex flex-col p-5 text-left disabled:opacity-70 md:col-span-2"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-sun-100 text-sun-700 transition group-hover:rotate-12">
            {busy === "surprise" ? <Spinner className="size-5" /> : <LuDices className="size-5" />}
          </span>
          <h3 className="mt-auto pt-10 text-base font-semibold">Surprise me</h3>
          <p className="text-[13px] text-ink-soft">One click — AI picks a random scenario.</p>
        </button>
      </div>
    </div>
  );
}

/** Mic input bar (replaces the text box): timer + waveform, Stop and Cancel. */
function RecorderBar({ disabled, onSend }: { disabled: boolean; onSend: (r: Recording) => void }) {
  const r = useRecorder(onSend, { transcribe: true });
  // Dev helper: type an answer instead of speaking (to try the depth rule quickly).
  const [typed, setTyped] = useState("");
  const [typedSecs, setTypedSecs] = useState(30);

  if (r.status === "denied" || r.status === "unsupported") return <MicHelp status={r.status} onSimulate={r.simulate} />;

  if (r.status === "recording") {
    return (
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <Button variant="ghost" onClick={r.cancel}>
          <LuX className="size-4" /> Cancel
        </Button>
        <div className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full bg-rose-50 px-4 ring-1 ring-rose-100">
          <RecDot />
          <span className="text-sm font-semibold text-rose-600 tabular-nums">{formatClock(r.elapsed)}</span>
          <Waveform analyser={r.analyser} className="min-w-0 flex-1" />
        </div>
        <Button variant="danger" size="lg" onClick={r.stop}>
          <LuSquare className="size-3.5 fill-current" /> Stop
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        onClick={r.start}
        disabled={disabled || r.status === "requesting"}
        className="group relative flex size-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-brand transition hover:scale-105 hover:bg-brand-700 disabled:scale-100 disabled:from-ink/20 disabled:to-ink/30 disabled:shadow-none"
        aria-label="Record answer"
      >
        {!disabled && (
          <span className="absolute inset-0 rounded-full bg-brand-400 opacity-0 transition group-hover:animate-ping group-hover:opacity-30" />
        )}
        {r.status === "requesting" ? <Spinner className="size-6" /> : <LuMic className="relative size-7" />}
      </button>
      {process.env.NODE_ENV !== "production" && (
        <details className="mt-1 w-full max-w-md text-xs text-ink-faint">
          <summary className="cursor-pointer text-center">Testing: type an answer instead</summary>
          <div className="mt-2 flex gap-2">
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Type your answer"
              className="min-w-0 flex-1 rounded-lg border border-ink/10 px-2 py-1.5 text-sm"
            />
            <input
              type="number"
              min={0}
              value={typedSecs}
              onChange={(e) => setTypedSecs(Number(e.target.value))}
              className="w-16 rounded-lg border border-ink/10 px-2 py-1.5 text-sm"
              aria-label="Seconds spoken"
            />
            <Button
              size="sm"
              disabled={disabled || !typed.trim()}
              onClick={() => {
                onSend({ url: null, durationSec: typedSecs, transcript: typed.trim() });
                setTyped("");
              }}
            >
              Send
            </Button>
          </div>
          <p className="mt-1 text-center">Seconds spoken: explanation questions need 25+ and a reason.</p>
        </details>
      )}
      <span className="text-xs font-medium text-ink-faint">
        {r.tooShort ? (
          <span className="font-semibold text-amber-700">Please say a bit more (at least 2 seconds)</span>
        ) : disabled ? (
          "AI is replying…"
        ) : r.status === "requesting" ? (
          "Waiting for microphone permission…"
        ) : (
          "Tap the mic to answer"
        )}
      </span>
    </div>
  );
}
