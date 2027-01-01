"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuDices,
  LuEye,
  LuEyeOff,
  LuFileText,
  LuFlag,
  LuMessageSquarePlus,
  LuMic,
  LuPencilLine,
  LuPlane,
  LuRotateCcw,
  LuBriefcase,
  LuSquare,
  LuUtensils,
  LuVolume2,
  LuX,
} from "react-icons/lu";
import { AnalyzingLoader } from "@/components/analyzing-loader";
import { Confetti } from "@/components/confetti";
import { AudioPlayer } from "@/components/audio-player";
import { AiBubble, ChatLayout, TypingIndicator, UserBubble } from "@/components/chat-layout";
import { FeedbackReport } from "@/components/feedback-report";
import { MicHelp, RecDot, useRecorder, Waveform } from "@/components/mic-recorder";
import { ConfirmDialog } from "@/components/ui/modal";
import { Button, Chip, Spinner } from "@/components/ui/primitives";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useCurrentUser } from "@/lib/auth";
import { nothingAnswered } from "@/lib/chat-state";
import { cn } from "@/lib/cn";
import { useMounted, useQuery, useSearchParam } from "@/lib/hooks";
import { formatClock, formatShortDate } from "@/lib/level";
import { roleplayApi, userApi } from "@/lib/mock/api";
import { ROLEPLAY_REAL, type StartInput, type TopicOffer } from "@/lib/roleplay-api";
import { classifyOfferReply, offerText } from "@/lib/topic-offer";
import type { ChatMessage, Recording, Report, RoleplayChat } from "@/lib/types";
import {
  isCurrentVoiceRun,
  newVoiceRun,
  playBeep,
  primeVoice,
  speakText,
  stopSpeaking,
  ttsSupported,
  VOICE_WAIT_MS,
} from "@/lib/voice";

const HIDE_TEXT_KEY = "speakly.roleplay.hideText";
type VoicePhase = "idle" | "speaking" | "waiting";

/** The page's voice, lent to the Surprise Me topic offer: speak, then beep and record. */
interface OfferVoice {
  ttsOk: boolean;
  voicePhase: VoicePhase;
  startSignal: number;
  /** Call in the click handler: unlocks sound and asks for the microphone once. */
  prime: () => void;
  say: (text: string) => void;
  stop: () => void;
}

const EXAMPLES = [
  { label: "Job interview", text: "Job interview for a software engineer", icon: LuBriefcase },
  { label: "Restaurant order", text: "Ordering at a restaurant", icon: LuUtensils },
  { label: "Airport check-in", text: "Airport check-in", icon: LuPlane },
];

/** The two ways to start a chat. Each has its own start screen and its own chat list. */
type Mode = "custom" | "surprise";
const MODES: Record<Mode, { label: string; text: string; icon: typeof LuDices; iconClass: string }> = {
  custom: {
    label: "Create my own",
    text: "Describe the situation you want to practise",
    icon: LuPencilLine,
    iconClass: "bg-brand-50 text-brand-600",
  },
  surprise: {
    label: "Surprise me",
    text: "One click — AI picks a random scenario.",
    icon: LuDices,
    iconClass: "bg-sun-100 text-sun-700",
  },
};
const MODE_ORDER: Mode[] = ["custom", "surprise"];
/** Chats from before the mode was kept count as "Create my own". */
const modeOf = (c: RoleplayChat): Mode => c.mode ?? "custom";
const isMode = (v: string | null | undefined): v is Mode => v === "custom" || v === "surprise";

function roleplayUrl(chatId: string | null, mode: Mode | null): string {
  if (chatId) return `/app/roleplay?chat=${chatId}`;
  return mode ? `/app/roleplay?mode=${mode}` : "/app/roleplay";
}

export default function RolePlayPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const toast = useToast();
  const chats = useQuery(() => roleplayApi.list(user.id), [user.id]);
  const chatParam = useSearchParam("chat");
  const modeParam = useSearchParam("mode");

  const [activeId, setActiveId] = useState<string | null>(null);
  /** The section picked on the first screen; null = both cards. */
  const [section, setSection] = useState<Mode | null>(null);
  const [chat, setChat] = useState<RoleplayChat | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const reportRef = useRef<HTMLDivElement | null>(null);
  /** The spoken goodbye of an auto-ended chat: it is let finish before moving to the feedback page. */
  const goodbyeRef = useRef<Promise<void> | null>(null);

  // ---- voice: the AI speaks the question, 2 s pause, a beep, then the recording starts by itself ----
  const mounted = useMounted();
  const ttsOk = mounted && ttsSupported();
  const [hideText, setHideText] = useState(
    () => typeof window !== "undefined" && localStorage.getItem(HIDE_TEXT_KEY) === "1",
  );
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const [startSignal, setStartSignal] = useState(0);
  const [recorderKey, setRecorderKey] = useState(0);

  useEffect(
    () => () => {
      newVoiceRun(); // leaving the page stops the voice
      stopSpeaking();
    },
    [],
  );

  /** Stops the spoken question / the wait before the beep, e.g. on leaving the chat. */
  const stopVoice = () => {
    newVoiceRun();
    stopSpeaking();
    setVoicePhase("idle");
  };

  const runVoice = async (text: string, record: boolean) => {
    if (!ttsSupported()) return;
    const id = newVoiceRun();
    const live = () => isCurrentVoiceRun(id);
    setVoicePhase("speaking");
    await speakText(text);
    if (!live()) return;
    if (!record) {
      setVoicePhase("idle");
      return;
    }
    setVoicePhase("waiting");
    await new Promise<void>((resolve) => setTimeout(resolve, VOICE_WAIT_MS));
    if (!live()) return;
    await playBeep();
    if (!live()) return;
    setVoicePhase("idle");
    setStartSignal((n) => n + 1); // the recorder starts right after the beep
  };

  /** Speaks the newest AI message; unless it is a goodbye, the learner's recording starts after the beep. */
  const playTurn = (c: RoleplayChat) => {
    const last = c.messages[c.messages.length - 1];
    if (!last || last.from !== "ai" || !last.text || c.ended) return;
    if (c.autoEnd) {
      stopVoice();
      goodbyeRef.current = speakText(last.text);
      return;
    }
    const record = c.phase === "checkpoint" ? c.checkpointVoice !== false : true;
    void runVoice(last.text, record);
  };

  const replay = (m: ChatMessage) => {
    if (!chat || !m.text) return;
    setRecorderKey((k) => k + 1); // cancels a recording in progress
    if (!chat.ended && chat.messages[chat.messages.length - 1]?.id === m.id) {
      playTurn(chat);
    } else {
      stopVoice();
      void speakText(m.text);
    }
  };

  const toggleHideText = () => {
    setHideText((h) => {
      localStorage.setItem(HIDE_TEXT_KEY, h ? "0" : "1");
      return !h;
    });
  };

  useEffect(() => {
    if (chatParam) setActiveId(chatParam);
  }, [chatParam]);

  useEffect(() => {
    if (isMode(modeParam)) setSection(modeParam);
  }, [modeParam]);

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

  // An open chat shows the list of its own section.
  const listedChat = chat?.id === activeId ? chat : chats.data?.find((c) => c.id === activeId);
  const shownMode: Mode | null = activeId ? (listedChat ? modeOf(listedChat) : section) : section;

  /** Opens a chat, or with null the start screen of a section (null = both cards). */
  const open = (id: string | null, mode: Mode | null = shownMode) => {
    stopVoice();
    setActiveId(id);
    setSection(mode);
    window.history.replaceState(null, "", roleplayUrl(id, mode));
  };

  const start = async (input: StartInput) => {
    void primeVoice(); // this click unlocks sound and asks for the microphone once
    const c = await roleplayApi.create(user.id, input);
    chats.reload();
    setChat(c);
    open(c.id);
    playTurn(c);
  };

  const [retrying, setRetrying] = useState(false);
  /** A new chat on the same scenario, for one the server has already closed. */
  const retry = async (scenario: string) => {
    setRetrying(true);
    try {
      await start({ kind: "custom", text: scenario });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't start the chat.", "error");
    } finally {
      setRetrying(false);
    }
  };

  /** End a chat → analyzing loader → the feedback page (the demo mock shows its report below the chat). */
  const runEnd = async (c: RoleplayChat) => {
    setAnalyzing(true);
    try {
      const r = await roleplayApi.end(c.id);
      if (ROLEPLAY_REAL) {
        await goodbyeRef.current;
        router.push(`/app/report/roleplay/${c.id}`);
        return;
      }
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

  /** The learner's choice at the checkpoint (continue or end), by button or by voice. */
  const submitCheckpoint = async (input: { choice: "continue" | "end" } | { rec: Recording }) => {
    if (!chat) return;
    stopVoice();
    if ("rec" in input) {
      setChat({
        ...chat,
        messages: [
          ...chat.messages,
          {
            id: "pending",
            from: "user",
            audioUrl: input.rec.url,
            durationSec: input.rec.durationSec,
            transcript: "Transcribing…",
          },
        ],
      });
    }
    setTyping(true);
    try {
      const updated = await roleplayApi.checkpoint(chat.id, input);
      setChat(updated);
      chats.reload();
      setTyping(false);
      playTurn(updated);
      if (updated.autoEnd) await runEnd(updated);
    } catch (e) {
      setChat(chat);
      toast(e instanceof Error ? e.message : "Couldn't send your choice.", "error");
    } finally {
      setTyping(false);
    }
  };

  const choose = (choice: "continue" | "end") => {
    setRecorderKey((k) => k + 1); // stops a recording that is in progress
    void submitCheckpoint({ choice });
  };

  const sendAnswer = async (rec: Recording) => {
    if (!chat) return;
    stopVoice();
    if (chat.phase === "checkpoint") return submitCheckpoint({ rec });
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
      playTurn(updated);
      // The chat ends only when the backend says so (the bonus-question limit); the learner ends it otherwise.
      if (updated.autoEnd) await runEnd(updated);
    } catch (e) {
      setChat(chat);
      toast(e instanceof Error ? e.message : "Couldn't send your answer.", "error");
    } finally {
      setTyping(false);
    }
  };

  const unanswered = chat ? chat.questions.length - chat.answeredCount : 0;

  const chatRow = (c: RoleplayChat) => {
    const incomplete = c.answeredCount < c.questions.length;
    return (
      <button
        key={c.id}
        data-close-drawer
        onClick={() => open(c.id, modeOf(c))}
        className={cn(
          "flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition",
          activeId === c.id ? "bg-white shadow-soft ring-1 ring-ink/5" : "hover:bg-white/60",
        )}
      >
        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", incomplete ? "bg-amber-400" : "bg-emerald-500")} />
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
  };

  // A section lists only its own chats. The first screen (both cards) has no chat list.
  const groups = (shownMode ? [shownMode] : []).map((mode) => ({
    mode,
    list: chats.data?.filter((c) => modeOf(c) === mode) ?? [],
  }));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="p-4">
        {shownMode && (
          <button
            type="button"
            data-close-drawer
            onClick={() => open(null, null)}
            className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft hover:text-ink"
          >
            <LuArrowLeft className="size-4" /> All role plays
          </button>
        )}
        <Button className="w-full" onClick={() => open(null)} data-close-drawer>
          <LuMessageSquarePlus className="size-4" /> New chat
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {chats.loading &&
          !chats.data &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="mx-2 mb-1 h-14" />)}
        {chats.error && <ErrorState message={chats.error} onRetry={chats.reload} className="py-6" />}
        {chats.data &&
          groups.map(({ mode, list }) => {
            const Icon = MODES[mode].icon;
            return (
              <section key={mode} className="mb-4">
                <div className="flex items-center gap-1.5 px-2 pb-2 text-xs font-semibold tracking-wider text-ink-faint uppercase">
                  <Icon className="size-3.5" /> {MODES[mode].label}
                </div>
                {list.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-ink-faint">No chats yet — start one!</p>
                ) : (
                  <div className="space-y-1">{list.map(chatRow)}</div>
                )}
              </section>
            );
          })}
      </div>
    </div>
  );

  // ---------- start screen ----------
  if (!activeId) {
    return (
      <ChatLayout
        sidebar={shownMode ? sidebar : undefined}
        header={
          <h1 className="font-display text-base font-semibold">
            New role play{shownMode && <span className="text-ink-soft"> · {MODES[shownMode].label}</span>}
          </h1>
        }
      >
        <StartScreen
          key={shownMode ?? "home"}
          mode={shownMode}
          counts={{
            custom: chats.data?.filter((c) => modeOf(c) === "custom").length ?? 0,
            surprise: chats.data?.filter((c) => modeOf(c) === "surprise").length ?? 0,
          }}
          onPick={(mode) => open(null, mode)}
          onStart={start}
          onOffer={roleplayApi.topicOffer}
          voice={{
            ttsOk,
            voicePhase,
            startSignal,
            prime: () => void primeVoice(),
            say: (text) => void runVoice(text, true),
            stop: stopVoice,
          }}
        />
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
        message={
          ROLEPLAY_REAL
            ? chat?.answeredCount === 1
              ? "With only one answer there will be no feedback. Answer at least two questions to get a report."
              : `You still have ${unanswered} unanswered question${unanswered > 1 ? "s" : ""}. Feedback covers only what you answered.`
            : `You still have ${unanswered} unanswered question${unanswered > 1 ? "s" : ""}. You'll get sample answers for all of them, but scores only count what you answered.`
        }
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
              {/* leaves the chat without ending it; it stays in the list and can be continued */}
              <button
                type="button"
                onClick={() => open(null)}
                disabled={typing || analyzing}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-ink-soft ring-1 ring-ink/10 transition hover:bg-white hover:ring-brand-300 disabled:opacity-50"
              >
                <LuArrowLeft className="size-4" /> Back
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="line-clamp-2 font-display text-base leading-tight font-semibold">{chat.scenario}</h1>
                <div className="mt-0.5 flex items-center gap-2">
                  {chat.ended ? (
                    <Chip tone={unanswered ? "amber" : "green"}>
                      {unanswered ? `Ended · ${unanswered} incomplete` : "Completed"}
                    </Chip>
                  ) : (
                    <>
                      {chat.phase ? (
                        <>
                          <Chip tone="green">Main questions done ✓</Chip>
                          <span className="text-[13px] font-semibold text-ink-soft">
                            {chat.phase === "extended" ? `Bonus question ${chat.bonusCount ?? 1}` : "Your choice"}
                          </span>
                        </>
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
                    </>
                  )}
                </div>
              </div>
              {!chat.ended && ttsOk && (
                <button
                  onClick={toggleHideText}
                  aria-pressed={hideText}
                  title={hideText ? "Show the text" : "Hide the text"}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 transition",
                    hideText
                      ? "bg-brand-600 text-white ring-brand-600"
                      : "bg-white text-ink-soft ring-ink/10 hover:ring-brand-300",
                  )}
                >
                  {hideText ? <LuEyeOff className="size-3.5" /> : <LuEye className="size-3.5" />}
                  <span className="sr-only xl:not-sr-only">{hideText ? "Text hidden" : "Hide text"}</span>
                </button>
              )}
              {/* before the first answer there is nothing to end: Back leaves the chat open */}
              {!chat.ended && !(ROLEPLAY_REAL && nothingAnswered(chat)) && (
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
            chat.phase === "checkpoint" ? (
              <div className="mx-auto flex max-w-3xl flex-col gap-3">
                <p className="text-center text-sm font-semibold text-ink-soft">
                  {chat.checkpointVoice === false
                    ? "Please choose with a button."
                    : "Say “continue” or “end” — or use a button."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => choose("continue")} disabled={typing || analyzing}>
                    Continue practising <LuArrowRight className="size-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => choose("end")} disabled={typing || analyzing}>
                    <LuFlag className="size-3.5" /> End chat
                  </Button>
                </div>
                {chat.checkpointVoice !== false && (
                  <RecorderBar
                    key={recorderKey}
                    disabled={typing || analyzing}
                    onSend={sendAnswer}
                    voicePhase={voicePhase}
                    startSignal={startSignal}
                    onReplay={ttsOk ? () => chat && playTurn(chat) : undefined}
                  />
                )}
              </div>
            ) : (
              <RecorderBar
                key={recorderKey}
                disabled={typing || analyzing}
                onSend={sendAnswer}
                voicePhase={voicePhase}
                startSignal={startSignal}
                onReplay={ttsOk ? () => chat && playTurn(chat) : undefined}
              />
            )
          ) : chat?.ended ? (
            <div className="flex items-center justify-center gap-3 py-1 text-sm text-ink-soft">
              This chat has ended.
              {ROLEPLAY_REAL &&
                (nothingAnswered(chat) ? (
                  <Button size="sm" variant="secondary" loading={retrying} onClick={() => retry(chat.scenario)}>
                    <LuRotateCcw className="size-4" /> Try this again
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => router.push(`/app/report/roleplay/${chat.id}`)}>
                    <LuFileText className="size-4" /> Feedback page
                  </Button>
                ))}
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
                  {hideText && ttsOk && !chat.ended ? (
                    <span className="font-medium text-ink-soft italic">Listen to the question</span>
                  ) : (
                    m.text
                  )}
                  {ttsOk && !chat.ended && m.text && (
                    <button
                      onClick={() => replay(m)}
                      aria-label="Replay this message"
                      className="ml-2 inline-flex size-6 items-center justify-center rounded-full align-middle text-brand-600 transition hover:bg-brand-50"
                    >
                      <LuVolume2 className="size-4" />
                    </button>
                  )}
                  {m.debug && process.env.NODE_ENV !== "production" && (
                    <span className="mt-1.5 block text-[11px] leading-snug whitespace-pre-line text-ink-faint">
                      {m.debug}
                    </span>
                  )}
                </AiBubble>
              ) : (
                <UserBubble key={m.id}>
                  {m.kind === "choice" ? (
                    <p className="font-semibold">{m.transcript}</p>
                  ) : (
                    <>
                      <AudioPlayer url={m.audioUrl} durationSec={m.durationSec ?? 0} tone="onBrand" className="-mx-1" />
                      <p
                        className={cn(
                          "mt-2 max-w-sm text-[13px] leading-snug text-white/80",
                          m.id === "pending" && "italic",
                        )}
                      >
                        {m.transcript}
                      </p>
                    </>
                  )}
                </UserBubble>
              ),
            )}
            {typing && <TypingIndicator />}
            {report && !ROLEPLAY_REAL && (
              <div ref={reportRef} className="scroll-mt-4 pt-6">
                <div className="mb-6 flex items-center gap-3 text-sm font-semibold text-ink-faint">
                  <span className="h-px flex-1 bg-line" /> Feedback report <span className="h-px flex-1 bg-line" />
                </div>
                <FeedbackReport report={report} onTryAgain={() => open(null)} onBack={() => router.push("/app")} />
              </div>
            )}
            {chat.ended && !report && !chatLoading && !ROLEPLAY_REAL && <Skeleton className="h-40" />}
          </div>
        )}
      </ChatLayout>
    </>
  );
}

function StartScreen({
  mode,
  counts,
  onPick,
  onStart,
  onOffer,
  voice,
}: {
  /** null = the two cards; otherwise that section's start card. */
  mode: Mode | null;
  counts: Record<Mode, number>;
  onPick: (mode: Mode) => void;
  onStart: (i: StartInput) => Promise<void>;
  onOffer: () => Promise<TopicOffer>;
  voice: OfferVoice;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"custom" | "surprise" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Surprise Me: the AI suggests a topic first; the learner starts it or switches (the offer holds 1 + 5 topics).
  const [offer, setOffer] = useState<TopicOffer | null>(null);
  const [offerAt, setOfferAt] = useState(0);
  const [offerNote, setOfferNote] = useState<string | null>(null);
  const topic = offer?.topics[offerAt];
  const switchesLeft = offer ? offer.topics.length - 1 - offerAt : 0;

  const go = async (input: StartInput) => {
    setBusy(input.kind);
    setError(null);
    try {
      await onStart(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the chat.");
      setBusy(null);
    }
  };

  /** Create my own: a spoken topic fills the text box (it can also be typed). */
  const sayTopic = (rec: Recording) => {
    const said = rec.transcript?.trim() ?? "";
    if (!said) {
      setError("I couldn't hear that. Please say it again, or type it in the box.");
      return;
    }
    setError(null);
    setText(said);
  };

  const openOffer = async () => {
    voice.prime();
    setBusy("surprise");
    setError(null);
    const o = await onOffer().catch(() => null);
    // No offer (backend down or no topics): start straight away as before.
    if (!o || o.topics.length === 0) return go({ kind: "surprise" });
    setBusy(null);
    setOffer(o);
    setOfferAt(0);
    setOfferNote(null);
    voice.say(offerText(o.topics[0], true));
  };

  const acceptOffer = () => {
    if (!offer || !topic) return;
    voice.stop();
    void go({ kind: "surprise", offerId: offer.offerId, topicId: topic.id });
  };

  const nextTopic = () => {
    if (!offer || switchesLeft <= 0) return;
    setOfferAt(offerAt + 1);
    setOfferNote(null);
    setError(null);
    voice.say(offerText(offer.topics[offerAt + 1], false));
  };

  const closeOffer = () => {
    voice.stop();
    setOffer(null);
    setOfferNote(null);
    setError(null);
  };

  /** A spoken answer to the offer: "yes" starts, "another topic" switches, anything else asks again. */
  const answerOffer = (rec: Recording) => {
    const reply = classifyOfferReply(rec.transcript ?? "");
    if (reply === "yes") return acceptOffer();
    if (reply === "another" && switchesLeft > 0) return nextTopic();
    const note =
      reply === "another"
        ? "That was the last topic I can offer. Shall we talk about this one?"
        : 'Sorry, I didn\'t catch that. Say "yes" to start, or "another topic" to switch.';
    setOfferNote(note);
    voice.say(note);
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
      {mode === null && (
        <div className="grid gap-4 md:grid-cols-2">
          {MODE_ORDER.map((m) => {
            const { label, text: about, icon: Icon, iconClass } = MODES[m];
            return (
              <button
                key={m}
                type="button"
                onClick={() => onPick(m)}
                className="card card-hover group animate-rise flex flex-col p-5 text-left"
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-xl transition group-hover:rotate-6",
                    iconClass,
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold">{label}</h3>
                <p className="mt-1 mb-6 text-[13px] text-ink-soft">{about}</p>
                <span className="mt-auto flex items-center justify-between border-t border-line pt-3 text-[13px]">
                  <span className="text-ink-faint">
                    {counts[m]} {counts[m] === 1 ? "chat" : "chats"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-600">
                    Open <LuArrowRight className="size-3.5 transition group-hover:translate-x-1" />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {mode === "custom" && (
        <div className="card animate-rise mx-auto flex max-w-2xl flex-col p-5">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <LuPencilLine className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold">Create my own</h3>
              <p className="text-[13px] text-ink-soft">Type or say the situation you want to practise</p>
            </div>
          </div>
          {/* Typed or spoken: what the mic hears fills the box, and it can still be edited. */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            aria-label="The situation you want to practise"
            placeholder="e.g. Job interview for a software engineer"
            className="w-full resize-none rounded-xl border border-ink/10 bg-canvas/50 p-3.5 text-sm placeholder:text-ink-faint focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none"
          />
          <div className="mt-4">
            <RecorderBar
              disabled={busy !== null}
              onSend={sayTopic}
              voicePhase="idle"
              startSignal={0}
              idleLabel={text ? "Tap the mic to say it again" : "Type it above, or tap the mic and say it"}
              typingHelper={false}
            />
          </div>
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
      )}
      {mode === "surprise" && offer && topic && (
        <div className="card animate-rise mx-auto flex w-full max-w-2xl flex-col gap-4 p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sun-100 text-sun-700">
              <LuDices className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] leading-relaxed">{offerText(topic, offerAt === 0)}</p>
              {topic.situation && <p className="mt-1 text-[13px] text-ink-soft">{topic.situation}</p>}
              {offerNote && <p className="mt-2 text-[13px] font-semibold text-amber-700">{offerNote}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={closeOffer} disabled={busy !== null}>
              <LuArrowLeft className="size-4" /> Back
            </Button>
            <span className="flex-1" />
            {switchesLeft > 0 && (
              <Button variant="secondary" onClick={nextTopic} disabled={busy !== null}>
                <LuRotateCcw className="size-4" /> Another topic ({switchesLeft} left)
              </Button>
            )}
            <Button onClick={acceptOffer} loading={busy === "surprise"} disabled={busy !== null}>
              Yes, let&apos;s start <LuArrowRight className="size-4" />
            </Button>
          </div>
          <div className="border-t border-line pt-4">
            <RecorderBar
              disabled={busy !== null}
              onSend={answerOffer}
              voicePhase={voice.voicePhase}
              startSignal={voice.startSignal}
              onReplay={voice.ttsOk ? () => voice.say(offerNote ?? offerText(topic, offerAt === 0)) : undefined}
            />
          </div>
        </div>
      )}
      {mode === "surprise" && !offer && (
        <button
          onClick={openOffer}
          disabled={busy !== null}
          className="card card-hover group animate-rise mx-auto flex w-full max-w-2xl flex-col items-center p-8 text-center disabled:opacity-70"
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-sun-100 text-sun-700 transition group-hover:rotate-12">
            {busy === "surprise" ? <Spinner className="size-6" /> : <LuDices className="size-6" />}
          </span>
          <h3 className="mt-4 text-lg font-semibold">Surprise me</h3>
          <p className="mt-1 text-[13px] text-ink-soft">AI suggests a topic. Say yes, or switch up to 5 times.</p>
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-brand-700">
            Start a surprise chat <LuArrowRight className="size-4" />
          </span>
        </button>
      )}
    </div>
  );
}

/** Mic input bar (replaces the text box): timer + waveform, Stop and Cancel. */
function RecorderBar({
  disabled,
  onSend,
  voicePhase,
  startSignal,
  onReplay,
  idleLabel = "Tap the mic to answer",
  typingHelper = true,
}: {
  disabled: boolean;
  onSend: (r: Recording) => void;
  /** "speaking" / "waiting" = the AI is asking and the recording has not started yet. */
  voicePhase: VoicePhase;
  /** Changes when the beep is over: the recording starts by itself. */
  startSignal: number;
  /** Absent when the browser cannot speak. */
  onReplay?: () => void;
  /** The hint under the mic while nothing is happening. */
  idleLabel?: string;
  /** The dev-only "type an answer instead" box; off where only speaking is allowed. */
  typingHelper?: boolean;
}) {
  const r = useRecorder(onSend, { transcribe: true });
  const seenSignal = useRef(startSignal);
  const { start: startRecording } = r;
  useEffect(() => {
    if (startSignal === seenSignal.current) return;
    seenSignal.current = startSignal;
    void startRecording();
  }, [startSignal, startRecording]);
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

  if (voicePhase !== "idle") {
    return (
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <div className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full bg-brand-50 px-4 ring-1 ring-brand-100">
          <LuVolume2 className="size-4 shrink-0 animate-pulse text-brand-600" />
          <span className="truncate text-sm font-semibold text-brand-700">
            {voicePhase === "speaking" ? "Listen to the question…" : "Get ready to answer…"}
          </span>
        </div>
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
      {typingHelper && process.env.NODE_ENV !== "production" && (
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
          idleLabel
        )}
      </span>
      {onReplay && !disabled && (
        <button onClick={onReplay} className="text-xs font-semibold text-brand-600 hover:underline">
          Replay the question
        </button>
      )}
    </div>
  );
}
