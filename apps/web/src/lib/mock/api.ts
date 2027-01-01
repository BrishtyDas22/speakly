/*
 * Mock API layer. Every function is async and returns plain JSON, so swapping
 * this file for real `fetch` calls later should not change any page.
 *
 * Dev helpers:
 *   - add `?mockError=1` to any URL to make every API call fail (tests error states)
 *   - "Reset demo data" in the sidebar footer restores the seed
 */
import type { GrammarCheck } from "../grammar-check";
import type { VocabularyCheck } from "../vocabulary-check";
import { ieltsToCefr, roundBand } from "../level";
import type {
  Cefr,
  Course,
  FluencyMeasures,
  Lesson,
  Recording,
  Report,
  RoleplayChat,
  SpeechCategory,
  Team,
  TimedWord,
  User,
} from "../types";
import {
  AI_ACKS,
  genericScenario,
  ROLEPLAY_SCENARIOS,
  SPEECH_TOPICS,
  SURPRISE_SCENARIOS,
  type Scenario,
} from "./content";
import { ROLE_TOPICS, topicsForRole } from "./role-content";
import { roleTargetOf } from "../job-roles";
import { reportScore, scaleOf, speechScores, type OtherFeedback } from "../scoring";
import { api } from "../api";
import { saveReport, syncReports } from "../report-sync";
import { getDb, saveDb } from "./db";
import { makeReport, templateToText, uid } from "./generate";
import {
  answerRealChat,
  checkpointRealChat,
  createRealChat,
  fetchRealTopicOffer,
  finishRealChat,
  ROLEPLAY_REAL,
  abandonRealChat,
  realChatModes,
  realSessionStatus,
  type StartInput,
  type TopicOffer,
} from "../roleplay-api";
import { reconcile } from "../chat-state";
import { retryToApi, SPEECH_REAL, submitToApi } from "../speech-api";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function shouldFail() {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("mockError");
}

async function call<T>(fn: () => T, ms = 450): Promise<T> {
  await sleep(ms + Math.random() * 250);
  if (shouldFail()) throw new Error("We couldn't reach the server. Please check your connection and try again.");
  const result = fn();
  return result === undefined ? result : (JSON.parse(JSON.stringify(result)) as T);
}

// ---------- helpers ----------

const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);

function reportsOf(userId: string) {
  return getDb()
    .reports.filter((r) => r.userId === userId)
    .sort(byDate);
}

/** With the real Role Play backend a made-up Role Play report must not count or be listed. */
const isMadeUpRoleplay = (r: Report): boolean => ROLEPLAY_REAL && r.type === "roleplay";

export function xpOf(userId: string): number {
  return getDb().reports.reduce((s, r) => (r.userId === userId && !isMadeUpRoleplay(r) ? s + r.xp : s), 0);
}

/** The user's real Role Play sessions (real mode only), newest first. */
function realChatsOf(userId: string) {
  return ROLEPLAY_REAL
    ? getDb()
        .chats.filter((c) => c.userId === userId && c.answeredCount > 0)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
}

function scored(userId: string) {
  return reportsOf(userId).filter((r) => r.ielts !== null);
}

function assignedCourses(user: User): Course[] {
  return getDb().courses.filter(
    (c) => c.assignedUserIds.includes(user.id) || (user.teamId !== null && c.assignedTeamIds.includes(user.teamId)),
  );
}

export interface TopicStatus {
  reportId: string;
  level: Cefr | null;
}

export interface CourseProgress extends Course {
  done: number;
  total: number;
  topicStatus: Record<string, TopicStatus>;
}

function withProgress(course: Course, userId: string): CourseProgress {
  const topicStatus: Record<string, TopicStatus> = {};
  for (const r of reportsOf(userId)) {
    if (r.courseId === course.id && r.topicId) topicStatus[r.topicId] = { reportId: r.id, level: r.level };
  }
  const total = course.lessons.reduce((s, l) => s + l.topics.length, 0);
  const ids = new Set(course.lessons.flatMap((l) => l.topics.map((t) => t.id)));
  const done = Object.keys(topicStatus).filter((id) => ids.has(id)).length;
  return { ...course, done, total, topicStatus };
}

function findUser(id: string) {
  const u = getDb().users.find((x) => x.id === id);
  if (!u) throw new Error("User not found.");
  return u;
}

function findScenario(name: string): Scenario {
  return [...ROLEPLAY_SCENARIOS, ...SURPRISE_SCENARIOS].find((s) => s.scenario === name) ?? genericScenario(name);
}

function currentBand(userId: string) {
  const s = scored(userId);
  return s.length ? s[s.length - 1].ielts! : 5;
}

// ---------- user: dashboard, profile, reports ----------

export interface DashboardData {
  xp: number;
  latest: Report | null;
  /** Latest score of each Speech Analyzer skill; `overall` needs all four. */
  speech: ReturnType<typeof speechScores>;
  recent: Report[];
  /** Real Role Play sessions (only with NEXT_PUBLIC_ROLEPLAY_API=real); they open the Role Play tab. */
  recentChats: RoleplayChat[];
  incompleteChat: RoleplayChat | null;
  sessions: number;
}

export const userApi = {
  dashboard: (userId: string) =>
    Promise.all([
      // Role Play and first assessment scores; without the server the saved reports still count.
      api<OtherFeedback>("/speech/reports/other-feedback").catch(() => null),
      syncReports(userId),
    ]).then(([other]) =>
      call<DashboardData>(() => {
        // In real mode a Role Play report is never made up (see roleplayApi.end), and one made earlier is hidden here.
        const all = reportsOf(userId).filter((r) => !isMadeUpRoleplay(r));
        const recentChats = realChatsOf(userId).slice(0, 5);
        const s = all.filter((r) => r.level !== null);
        const open = getDb()
          .chats.filter((c) => c.userId === userId && c.answeredCount < c.questions.length)
          .sort((a, b) => Number(a.ended) - Number(b.ended) || b.createdAt.localeCompare(a.createdAt));
        return {
          xp: xpOf(userId),
          latest: s[s.length - 1] ?? null,
          speech: speechScores(all, other),
          recent: [...all].reverse().slice(0, 5),
          recentChats,
          incompleteChat: open[0] ?? null,
          sessions: all.length + recentChats.length,
        };
      }),
    ),
  profile: (userId: string) =>
    syncReports(userId).then(() =>
      call(() => {
        const user = findUser(userId);
        const team = getDb().teams.find((t) => t.id === user.teamId) ?? null;
        const all = reportsOf(userId).filter((r) => !isMadeUpRoleplay(r));
        const s = all.filter((r) => r.ielts !== null);
        return {
          user,
          team,
          reports: [...all].reverse(),
          chats: realChatsOf(userId),
          first: s[0] ?? null,
          latest: s[s.length - 1] ?? null,
          xp: xpOf(userId),
        };
      }),
    ),
  report: (reportId: string, userId?: string) =>
    syncReports(userId).then(() =>
      call(() => {
        const r = getDb().reports.find((x) => x.id === reportId && (!userId || x.userId === userId));
        if (!r) throw new Error("This report doesn't exist or you don't have access to it.");
        return r;
      }),
    ),
};

// ---------- speech analyzer ----------

// ---------- speech analyzer ----------

/** The report page and the history read reports from the local db, so the API's report is put there. */
function keepRealReport(report: Report): Report {
  getDb().reports.push(report);
  saveDb();
  return report;
}

/**
 * Sends a recording to our API and returns the parsed JSON.
 * Reads the reply as text first: if the reply is not JSON (for example a Next.js error page),
 * the user sees a clear message instead of "Unexpected token".
 */
async function postAudio<T>(url: string, recording: Recording, fields?: Record<string, string>): Promise<T> {
  if (!recording.url) throw new Error("There's no audio to analyse. Please record your answer first.");

  let blob: Blob;
  try {
    blob = await fetch(recording.url).then((r) => r.blob());
  } catch {
    throw new Error("We couldn't read your recording. Please record it again.");
  }

  let response: Response;
  try {
    const form = new FormData();
    form.append("audio", blob, "recording.webm");
    for (const [name, value] of Object.entries(fields ?? {})) form.append(name, value);
    response = await fetch(url, { method: "POST", body: form, credentials: "same-origin" });
  } catch {
    throw new Error("We couldn't reach the server. Please try again.");
  }

  const raw = await response.text();
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error(`The server sent an unexpected reply (status ${response.status}). Please try again.`);
  }

  if (!response.ok) {
    const body = data as { error?: { message?: string }; message?: string | string[] } | null;
    const message = body?.error?.message ?? (typeof body?.message === "string" ? body.message : undefined);
    throw new Error(message ?? "The analysis failed. Please try again.");
  }
  return data as T;
}

interface TranscriptData {
  words?: TimedWord[];
  duration?: number;
  text?: string;
}

/** What the pronunciation endpoint returns (the result is also under `pronunciation`). */
type PronunciationReply = { transcript?: TranscriptData; pronunciation?: Report["pronunciation"] } & Record<
  string,
  unknown
>;

/** The grammar check of one recording: what was said, mistakes included, and each mistake. */
export async function checkGrammarAudio(
  recording: Recording,
): Promise<{ transcript: TranscriptData; grammar: GrammarCheck }> {
  return postAudio("/api/speech/grammar", recording);
}

/** The vocabulary check of one recording: what was said and the words that could be better. */
export async function checkVocabularyAudio(
  recording: Recording,
): Promise<{ transcript: TranscriptData; vocabulary: VocabularyCheck }> {
  return postAudio("/api/speech/vocabulary", recording);
}

export const speechApi = {
  /** Analyse a failed session again with the recording the API already has (no new upload). */
  retry: async (input: { sessionId: string; recording: Recording }) => keepRealReport(await retryToApi(input)),
  /** All Speech Analyzer topics for the topic picker, optionally filtered by category. */
  topics: (category?: SpeechCategory, roleId?: string) =>
    call(() => {
      const all = roleId ? topicsForRole(roleId) : SPEECH_TOPICS;
      const list = category ? all.filter((t) => t.category === category) : all;
      return list.map(({ id, topic, description, image, questions, category }) => ({
        id,
        topic,
        description,
        image,
        category,
        count: questions.length,
      }));
    }, 350),
  topic: (id: string) =>
    call(() => {
      const t = SPEECH_TOPICS.find((x) => x.id === id) ?? ROLE_TOPICS.find((x) => x.id === id);
      if (!t) throw new Error("This topic could not be found.");
      return { topic: t.topic, questions: t.questions };
    }, 600),
  courseTopic: (courseId: string, topicId: string) =>
    call(() => {
      const c = getDb().courses.find((x) => x.id === courseId);
      const t = c?.lessons.flatMap((l) => l.topics).find((x) => x.id === topicId);
      if (!c || !t) throw new Error("This course topic could not be found.");
      return { topic: t.title, questions: t.questions, courseName: c.name };
    }),

  /**
   * One tab = one kind of feedback. The tab (`category`) decides the endpoint:
   *   pronunciation -> /api/speech/pronunciation  (only pronunciation feedback)
   *   everything else -> /api/speech/analyze      (fluency feedback only for "fluency" or a course topic)
   * Feedback of one tab is never stored in the report of another tab.
   */
  submit: async (input: {
    userId: string;
    topic: string;
    questions: string[];
    recording: Recording;
    courseId?: string;
    topicId?: string;
    category?: SpeechCategory;
    /** "My role" practice: the report keeps this role's target. */
    roleId?: string;
    /** The questions are sentences the learner reads aloud (pronunciation). */
    readAloud?: boolean;
  }) => {
    // With NEXT_PUBLIC_SPEECH_API=real the session API analyses the topic and saves the report itself.
    // Grammar has its own check, and role topics are not in the API.
    const elsewhere = input.courseId || input.roleId || input.category === "grammar" || input.category === "vocabulary";
    const speechTopicId = elsewhere ? undefined : SPEECH_TOPICS.find((t) => t.topic === input.topic)?.id;
    if (SPEECH_REAL && speechTopicId) {
      return keepRealReport(await submitToApi({ speechTopicId, recording: input.recording }));
    }

    const usePronunciation = input.category === "pronunciation";
    const keepFluency = !input.category || input.category === "fluency";

    const base = {
      id: uid("r"),
      userId: input.userId,
      type: (input.courseId ? "course" : "speech") as Report["type"],
      topic: input.topic,
      date: new Date().toISOString(),
      xp: 0,
      ielts: null,
      toefl: null,
      criteria: null,
      skills: null,
      questions: input.questions.map((q) => ({
        question: q,
        answered: true,
        audioUrl: null,
        durationSec: 0,
        transcript: [],
      })),
      courseId: input.courseId,
      topicId: input.topicId,
      category: input.category,
      // A role target is about fluency and pronunciation only.
      roleTarget: ["grammar", "vocabulary"].includes(input.category ?? "") ? undefined : roleTargetOf(input.roleId),
    };

    if (usePronunciation) {
      const data = await postAudio<PronunciationReply>(
        "/api/speech/pronunciation",
        input.recording,
        input.readAloud ? { text: input.questions.join(" "), readAloud: "true" } : undefined,
      );
      const result = (data.pronunciation ?? data) as NonNullable<Report["pronunciation"]>;
      const words = data.transcript?.words ?? [];
      if (words.length === 0) throw new Error("We couldn't hear any speech in your recording. Please try again.");
      const duration = data.transcript?.duration ?? input.recording.durationSec;
      const r = result as { cefr?: string; band?: string; tips?: string[] };

      const report: Report = {
        ...base,
        durationSec: duration,
        audio: { url: input.recording.url, durationSec: duration },
        level: null,
        tips: r.tips ?? [],
        pronunciation: result,
        timedWords: words,
        toeflDetail: null,
        cefrDetail: null,
        fixes: null,
        feedback: null,
      };
      return keep(withLevel(report));
    }

    if (input.category === "grammar") {
      const { transcript, grammar } = await checkGrammarAudio(input.recording);
      if (!transcript.words?.length) {
        throw new Error("We couldn't hear any speech in your recording. Please try again.");
      }
      const duration = transcript.duration ?? input.recording.durationSec;
      return keep(
        withLevel({
          ...base,
          durationSec: duration,
          audio: { url: input.recording.url, durationSec: duration },
          level: null,
          tips: [],
          grammar,
          toeflDetail: null,
          cefrDetail: null,
          fixes: null,
          feedback: null,
        }),
      );
    }

    if (input.category === "vocabulary") {
      const { transcript, vocabulary } = await checkVocabularyAudio(input.recording);
      if (!transcript.words?.length) {
        throw new Error("We couldn't hear any speech in your recording. Please try again.");
      }
      const duration = transcript.duration ?? input.recording.durationSec;
      return keep(
        withLevel({
          ...base,
          durationSec: duration,
          audio: { url: input.recording.url, durationSec: duration },
          level: null,
          tips: [],
          vocabulary,
          toeflDetail: null,
          cefrDetail: null,
          fixes: null,
          feedback: null,
        }),
      );
    }

    const transcript = await transcribeRecording(input.recording);
    const report: Report = {
      ...base,
      durationSec: transcript.duration,
      audio: { url: input.recording.url, durationSec: transcript.duration },
      level: null,
      tips: keepFluency ? fluencyLines(transcript.fluency) : [],
      fluency: keepFluency ? (transcript.fluency ?? undefined) : undefined,
      timedWords: transcript.words,
      toeflDetail: null,
      cefrDetail: null,
      fixes: null,
      feedback: null,
    };
    return keep(withLevel(report));
  },
};

/** The level of a real report comes from its score, on the one scale. */
function withLevel(report: Report): Report {
  const scored = reportScore(report);
  return { ...report, level: scored ? scaleOf(scored.score).cefr : null };
}

/** Saves a new report to the database and keeps a copy in the browser. */
async function keep(report: Report): Promise<Report> {
  // Demo course topics are not in the database, so their reports stay in the browser.
  const inDatabase =
    report.type === "speech" || (report.type === "course" && process.env.NEXT_PUBLIC_COURSES_API === "real");
  if (inDatabase && !(await saveReport(report))) report.unsaved = true;
  const db = getDb();
  db.reports.push(report);
  saveDb();
  return report;
}

/** Plain lines for the report's tips list, until the report page has its own fluency section. */
function fluencyLines(f: FluencyMeasures | null): string[] {
  if (!f) return [];
  const fillers = Object.entries(f.fillers.counts)
    .map(([word, n]) => `${word} x${n}`)
    .join(", ");
  return [
    f.band.too_short ? "Fluency band: speech too short to score" : `Fluency band: ${f.band.band}`,
    `Pauses: ${f.pauses.total} (${f.pauses.long_total} long), longest ${f.pauses.longest}s`,
    `Speaking pace: ${f.wpm} words per minute`,
    `Filler words: ${f.fillers.total}${fillers ? ` (${fillers})` : ""}`,
    `Repeated words or phrases: ${f.repetitions.total}`,
    `Self-corrections: ${f.selfCorrections.total}`,
    `Linking words: ${f.linkers.total_strong} strong, ${f.linkers.total_weak} basic`,
  ];
}

/** Sends the recording to our API (which forwards it to the AI service). Returns the transcript and fluency measures. */
async function transcribeRecording(
  recording: Recording,
): Promise<{ words: TimedWord[]; duration: number; fluency: FluencyMeasures | null }> {
  const data = await postAudio<{ transcript?: TranscriptData; fluency?: FluencyMeasures }>(
    "/api/speech/analyze",
    recording,
  );
  const words = data.transcript?.words ?? [];
  if (words.length === 0) throw new Error("We couldn't hear any speech in your recording. Please try again.");
  return {
    words,
    duration: data.transcript?.duration ?? recording.durationSec,
    fluency: data.fluency ?? null,
  };
}

// ---------- role play ----------

/** Demo mode: what the AI asks after the required questions, and its bonus questions. */
const MOCK_CHECKPOINT_TEXT =
  "You've completed all the main questions. Would you like to keep practising with a few more questions, or end here?";
const MOCK_BONUS_QUESTIONS = [
  "What else comes to your mind about this topic?",
  "Is there anything you would do differently next time?",
  "What was the hardest part for you?",
  "What advice would you give to a friend in this situation?",
  "What do you enjoy most about it?",
  "How has this changed over the years?",
];

/** Demo mode: a tiny version of the backend's checkpoint rule. */
function mockCheckpointChoice(said: string): "continue" | "end" | "unclear" {
  const t = said.toLowerCase();
  if (/\b(don'?t|do not|not)\s+(want\s+to\s+)?(stop|end|finish|finished|quit|done|enough)\b/.test(t)) return "continue";
  if (/\b(end|stop|finish|done|enough|no|nope|that'?s all)\b/.test(t)) return "end";
  if (/\b(continue|keep going|more|yes|yeah|sure|ok|okay|go on)\b/.test(t)) return "continue";
  return "unclear";
}

/** Chats saved before `mode` was kept: read it from the server's chat list once. Never blocks the list. */
async function fillChatModes(userId: string): Promise<void> {
  const db = getDb();
  if (!db.chats.some((c) => c.userId === userId && !c.mode)) return;
  try {
    const modes = await realChatModes();
    for (const c of db.chats) if (!c.mode && modes[c.id]) c.mode = modes[c.id];
    saveDb();
  } catch {
    // backend down: those chats are listed under "Create my own"
  }
}

/** The demo's Surprise Me topics; a topic id is "mock-<index>" into this list. */
const mockSurprisePool = () => [...SURPRISE_SCENARIOS, ...ROLEPLAY_SCENARIOS];

export const roleplayApi = {
  list: async (userId: string) => {
    if (ROLEPLAY_REAL) await fillChatModes(userId);
    return call(
      () =>
        getDb()
          .chats.filter((c) => c.userId === userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      350,
    );
  },
  get: async (chatId: string) => {
    const chat = await call(() => {
      const c = getDb().chats.find((x) => x.id === chatId);
      if (!c) throw new Error("Chat not found.");
      return c;
    }, 250);
    if (ROLEPLAY_REAL) await syncWithServer(chatId);
    return getDb().chats.find((x) => x.id === chatId) ?? chat;
  },
  /** Surprise Me: the topic the AI suggests first and the ones the learner can switch to. */
  topicOffer: (): Promise<TopicOffer> =>
    ROLEPLAY_REAL
      ? fetchRealTopicOffer()
      : call(() => {
          const pool = mockSurprisePool();
          const order = pool.map((_, i) => i).sort(() => Math.random() - 0.5);
          return {
            offerId: "mock",
            topics: order.slice(0, 6).map((i) => ({
              id: `mock-${i}`,
              title: pool[i].scenario,
              situation: pool[i].questions[0],
              aiRole: "",
              userRole: "",
            })),
          };
        }, 400),
  // With NEXT_PUBLIC_ROLEPLAY_API=real, Role Play talks to the NestJS backend (lib/roleplay-api.ts); otherwise the demo mock runs.
  create: (userId: string, input: StartInput) =>
    ROLEPLAY_REAL
      ? createRealChat(userId, input)
      : call(() => {
          let s: Scenario;
          if (input.kind === "surprise") {
            const pool = mockSurprisePool();
            const picked = input.topicId?.startsWith("mock-") ? pool[Number(input.topicId.slice(5))] : undefined;
            s = picked ?? pool[Math.floor(Math.random() * pool.length)];
          } else {
            const text = input.text.trim();
            const lower = text.toLowerCase();
            s =
              (lower.includes("interview") && ROLEPLAY_SCENARIOS[0]) ||
              (lower.includes("restaurant") && ROLEPLAY_SCENARIOS[1]) ||
              (lower.includes("airport") && ROLEPLAY_SCENARIOS[2]) ||
              genericScenario(text);
            s = { ...s, scenario: text };
          }
          const id = uid("ch");
          const chat: RoleplayChat = {
            id,
            userId,
            scenario: s.scenario,
            mode: input.kind,
            createdAt: new Date().toISOString(),
            questions: s.questions,
            sampleAnswers: s.samples,
            answeredCount: 0,
            ended: false,
            messages: [{ id: uid("m"), from: "ai", text: s.questions[0], questionIndex: 0 }],
          };
          getDb().chats.push(chat);
          saveDb();
          return chat;
        }, 1100),
  answer: (chatId: string, rec: Recording) =>
    ROLEPLAY_REAL
      ? answerRealChat(chatId, rec)
      : call(() => {
          const chat = getDb().chats.find((x) => x.id === chatId);
          if (!chat || chat.ended) throw new Error("This chat has already ended.");
          const s = findScenario(chat.scenario);
          const i = chat.answeredCount;
          if (chat.phase === "extended") {
            const n = (chat.bonusCount ?? 1) + 1;
            chat.messages.push({
              id: uid("m"),
              from: "user",
              audioUrl: rec.url,
              durationSec: rec.durationSec,
              transcript: rec.transcript || templateToText(s.answers[i % s.answers.length]),
            });
            chat.bonusCount = n;
            chat.messages.push({
              id: uid("m"),
              from: "ai",
              text: `${AI_ACKS[n % AI_ACKS.length]} ${MOCK_BONUS_QUESTIONS[(n - 1) % MOCK_BONUS_QUESTIONS.length]}`,
            });
            saveDb();
            return chat;
          }
          chat.messages.push({
            id: uid("m"),
            from: "user",
            audioUrl: rec.url,
            durationSec: rec.durationSec,
            transcript: templateToText(s.answers[i % s.answers.length]),
            questionIndex: i,
          });
          chat.answeredCount = i + 1;
          if (chat.answeredCount < chat.questions.length) {
            chat.messages.push({
              id: uid("m"),
              from: "ai",
              questionIndex: i + 1,
              text: `${AI_ACKS[i % AI_ACKS.length]} ${chat.questions[i + 1]}`,
            });
          } else {
            chat.phase = "checkpoint";
            chat.checkpointVoice = true;
            chat.messages.push({ id: uid("m"), from: "ai", text: MOCK_CHECKPOINT_TEXT });
          }
          saveDb();
          return chat;
        }, 1300),
  /** After the required questions: continue (bonus questions) or end. By button (`choice`) or by voice (`rec`). */
  checkpoint: (chatId: string, input: { choice: "continue" | "end" } | { rec: Recording }) =>
    ROLEPLAY_REAL
      ? checkpointRealChat(chatId, input)
      : call(() => {
          const chat = getDb().chats.find((x) => x.id === chatId);
          if (!chat || chat.ended) throw new Error("This chat has already ended.");
          const said = "rec" in input ? (input.rec.transcript ?? "") : "";
          const choice = "choice" in input ? input.choice : mockCheckpointChoice(said);
          if ("rec" in input) {
            chat.messages.push({
              id: uid("m"),
              from: "user",
              audioUrl: input.rec.url,
              durationSec: input.rec.durationSec,
              transcript: said || "(no speech recognised)",
            });
          } else {
            chat.messages.push({
              id: uid("m"),
              from: "user",
              kind: "choice",
              transcript: input.choice === "continue" ? "Continue" : "End chat",
            });
          }
          if (choice === "continue") {
            chat.phase = "extended";
            chat.checkpointVoice = undefined;
            chat.bonusCount = 1;
            chat.messages.push({
              id: uid("m"),
              from: "ai",
              text: `Great, let's keep going! ${MOCK_BONUS_QUESTIONS[0]}`,
            });
          } else if (choice === "end") {
            chat.autoEnd = true;
            chat.messages.push({
              id: uid("m"),
              from: "ai",
              text: "Thank you for practising with me! Let me put your feedback together.",
            });
          } else {
            chat.checkpointVoice = false;
            chat.messages.push({
              id: uid("m"),
              from: "ai",
              text: "Sorry, I didn't catch that. Please use the buttons: Continue or End chat.",
            });
          }
          saveDb();
          return JSON.parse(JSON.stringify(chat)) as RoleplayChat;
        }, 900),
  end: async (chatId: string) => {
    // Real backend: the chat is ended there too, so its assessment and report start.
    if (ROLEPLAY_REAL) {
      if (getDb().chats.find((x) => x.id === chatId)?.phase) await finishRealChat(chatId);
      else await abandonRealChat(chatId);
    }
    return endMockReport(chatId);
  },
};

/** See reconcile(). If the server cannot say, the browser's copy is shown as it is. */
async function syncWithServer(chatId: string): Promise<void> {
  try {
    const status = await realSessionStatus(chatId);
    const chat = getDb().chats.find((x) => x.id === chatId);
    if (!chat || !status) return;
    const next = reconcile(chat, status);
    if (next.abandon) await abandonRealChat(chatId);
    chat.ended = next.ended;
    saveDb();
  } catch {
    // backend down, or a chat the server does not know
  }
}

const endMockReport = (chatId: string) =>
  call(() => {
    const db = getDb();
    const chat = db.chats.find((x) => x.id === chatId);
    if (!chat) throw new Error("Chat not found.");
    if (ROLEPLAY_REAL) {
      // The real report comes from the assessment queue (see AssessmentPanel). Do not add a made-up report,
      // which would also show up on the dashboard with sample scores.
      chat.ended = true;
      saveDb();
      return null;
    }
    if (chat.reportId) return db.reports.find((r) => r.id === chat.reportId)!;
    const s = findScenario(chat.scenario);
    const audio = chat.questions.map((_, i) => {
      const m = chat.messages.find((x) => x.from === "user" && x.questionIndex === i);
      return { url: m?.audioUrl ?? null, durationSec: m?.durationSec ?? 0 };
    });
    const report = makeReport({
      rng: Math.random,
      id: uid("r"),
      userId: chat.userId,
      type: "roleplay",
      topic: chat.scenario,
      date: new Date().toISOString(),
      band: Math.min(8.5, currentBand(chat.userId) + 0.25),
      questions: chat.questions,
      answered: chat.questions.map((_, i) => i < chat.answeredCount),
      templates: s.answers,
      samples: chat.sampleAnswers,
      audio,
    });
    db.reports.push(report);
    chat.ended = true;
    chat.reportId = report.id;
    saveDb();
    return report;
  }, 3600);

// ---------- courses (user side) ----------

export const courseApi = {
  mine: (userId: string) => call(() => assignedCourses(findUser(userId)).map((c) => withProgress(c, userId))),
  detail: (userId: string, courseId: string) =>
    call(() => {
      const c = assignedCourses(findUser(userId)).find((x) => x.id === courseId);
      if (!c) throw new Error("This course isn't assigned to you.");
      return withProgress(c, userId);
    }),
};

// ---------- admin ----------

export interface Snapshot {
  level: Cefr;
  ielts: number;
}

export interface UserRow {
  user: User;
  team: Team | null;
  first: Snapshot | null;
  current: Snapshot | null;
  improvement: number | null;
  activities: number;
  xp: number;
}

export interface TeamSummary {
  team: Team;
  members: User[];
  avgIelts: number | null;
  avgLevel: Cefr | null;
}

function snap(r: Report | undefined): Snapshot | null {
  return r && r.ielts !== null && r.level ? { level: r.level, ielts: r.ielts } : null;
}

function teamSummary(team: Team): TeamSummary {
  const members = getDb().users.filter((u) => u.teamId === team.id);
  const bands = members.map((m) => currentBand(m.id));
  const avg = bands.length ? roundBand(bands.reduce((a, b) => a + b, 0) / bands.length) : null;
  return { team, members, avgIelts: avg, avgLevel: avg === null ? null : ieltsToCefr(avg) };
}

function cloneLessons(lessons: Lesson[]): Lesson[] {
  return lessons.map((l) => ({
    id: uid("l"),
    title: l.title,
    video: l.video,
    notes: l.notes,
    gapExercise: l.gapExercise,
    words: l.words,
    topics: l.topics.map((t) => ({ id: uid("t"), title: t.title, questions: [...t.questions] })),
  }));
}

export const adminApi = {
  users: () =>
    call<UserRow[]>(() => {
      const db = getDb();
      return db.users
        .filter((u) => u.role === "user")
        .map((u) => {
          const s = scored(u.id);
          const first = snap(s[0]);
          const current = snap(s[s.length - 1]);
          return {
            user: u,
            team: db.teams.find((t) => t.id === u.teamId) ?? null,
            first,
            current,
            improvement: first && current ? current.ielts - first.ielts : null,
            activities: reportsOf(u.id).length,
            xp: xpOf(u.id),
          };
        });
    }),
  userDetail: (userId: string) =>
    call(() => {
      const user = findUser(userId);
      if (user.role !== "user") throw new Error("User not found.");
      const db = getDb();
      const all = reportsOf(userId);
      return {
        user,
        team: db.teams.find((t) => t.id === user.teamId) ?? null,
        scored: all.filter((r) => r.ielts !== null),
        reports: [...all].reverse(),
        courses: assignedCourses(user).map((c) => withProgress(c, userId)),
        xp: xpOf(userId),
      };
    }),
  report: (reportId: string) => userApi.report(reportId),

  teams: () => call(() => getDb().teams.map(teamSummary)),
  allUsers: () => call(() => getDb().users.filter((u) => u.role === "user"), 250),
  createTeam: (name: string, description: string) =>
    call(() => {
      const t: Team = { id: uid("t"), name: name.trim(), description: description.trim() };
      getDb().teams.push(t);
      saveDb();
      return teamSummary(t);
    }),
  updateTeam: (teamId: string, patch: Partial<Pick<Team, "name" | "description">>) =>
    call(() => {
      const t = getDb().teams.find((x) => x.id === teamId);
      if (!t) throw new Error("Team not found.");
      Object.assign(t, patch);
      saveDb();
      return teamSummary(t);
    }),
  deleteTeam: (teamId: string) =>
    call(() => {
      const db = getDb();
      db.teams = db.teams.filter((t) => t.id !== teamId);
      db.users.forEach((u) => {
        if (u.teamId === teamId) u.teamId = null;
      });
      db.courses.forEach((c) => {
        c.assignedTeamIds = c.assignedTeamIds.filter((id) => id !== teamId);
      });
      saveDb();
      return true;
    }),
  setTeam: (userIds: string[], teamId: string | null) =>
    call(() => {
      getDb().users.forEach((u) => {
        if (userIds.includes(u.id)) u.teamId = teamId;
      });
      saveDb();
      return true;
    }, 350),

  courses: () =>
    call(() =>
      getDb().courses.map((c) => {
        const db = getDb();
        const ids = new Set(c.assignedUserIds);
        db.users.forEach((u) => {
          if (u.teamId && c.assignedTeamIds.includes(u.teamId)) ids.add(u.id);
        });
        return { course: c, assignees: ids.size };
      }),
    ),
  course: (courseId: string) =>
    call(() => {
      const c = getDb().courses.find((x) => x.id === courseId);
      if (!c) throw new Error("Course not found.");
      return c;
    }, 300),
  saveCourse: (course: Omit<Course, "id" | "createdAt" | "assignedUserIds" | "assignedTeamIds"> & { id?: string }) =>
    call(() => {
      const db = getDb();
      const existing = course.id ? db.courses.find((c) => c.id === course.id) : undefined;
      if (existing) {
        Object.assign(existing, { name: course.name, description: course.description, lessons: course.lessons });
        saveDb();
        return existing;
      }
      const c: Course = {
        ...course,
        id: uid("c"),
        createdAt: new Date().toISOString(),
        assignedUserIds: [],
        assignedTeamIds: [],
      };
      db.courses.unshift(c);
      saveDb();
      return c;
    }, 700),
  deleteCourse: (courseId: string) =>
    call(() => {
      const db = getDb();
      db.courses = db.courses.filter((c) => c.id !== courseId);
      saveDb();
      return true;
    }),
  assign: (courseId: string, userIds: string[], teamIds: string[]) =>
    call(() => {
      const db = getDb();
      const c = db.courses.find((x) => x.id === courseId);
      if (!c) throw new Error("Course not found.");
      c.assignedUserIds = Array.from(new Set([...c.assignedUserIds, ...userIds]));
      c.assignedTeamIds = Array.from(new Set([...c.assignedTeamIds, ...teamIds]));
      const reached = new Set(userIds);
      db.users.forEach((u) => {
        if (u.teamId && teamIds.includes(u.teamId)) reached.add(u.id);
      });
      saveDb();
      return reached.size;
    }, 600),
  allLessons: () =>
    call(() =>
      getDb().courses.flatMap((c) => c.lessons.map((l) => ({ courseId: c.id, courseName: c.name, lesson: l }))),
    ),
  composeLessons: (lessons: Lesson[]) => cloneLessons(lessons),

  /** Mock "AI" course builder. Understands a few simple instructions. */
  aiBuild: (prompt: string, draft: CourseDraft | null) => call(() => aiCourseReply(prompt, draft), 1400),
};

// ---------- mock AI course builder ----------

export interface CourseDraft {
  id?: string;
  name: string;
  description: string;
  lessons: Lesson[];
}

const LESSON_ANGLES = [
  "Key vocabulary",
  "Common situations",
  "Asking and answering questions",
  "Describing experiences",
  "Giving opinions",
  "Handling difficult moments",
  "Putting it all together",
];

function makeQuestions(subject: string, n: number, offset = 0): string[] {
  const bank = [
    `How would you describe ${subject} to a friend?`,
    `What is the most important thing to remember about ${subject}?`,
    `Tell me about a time you experienced ${subject}.`,
    `What advice would you give someone new to ${subject}?`,
    `What makes ${subject} difficult for many people?`,
    `How has your view of ${subject} changed over time?`,
    `What would you do differently next time in ${subject}?`,
  ];
  return Array.from({ length: n }, (_, i) => bank[(i + offset) % bank.length]);
}

function aiCourseReply(prompt: string, draft: CourseDraft | null): { reply: string; draft: CourseDraft | null } {
  const p = prompt.trim();
  const lower = p.toLowerCase();

  if (!draft || /\b(build|create|make)\b.*\bcourse\b/.test(lower)) {
    const n = Math.min(8, Math.max(1, Number(lower.match(/(\d+)\s*-?\s*lessons?/)?.[1] ?? 3)));
    const level = p.match(/\b([ABC][12])\b/i)?.[1]?.toUpperCase() ?? "B1";
    const subject = (
      lower.match(/\b(?:on|about)\s+(.+?)(?:\s+for\s+[abc][12].*)?(?:\s+level)?[.!]?$/)?.[1] ?? "everyday English"
    ).trim();
    const lessons: Lesson[] = Array.from({ length: n }, (_, i) => ({
      id: uid("l"),
      title: `${LESSON_ANGLES[i % LESSON_ANGLES.length]}: ${subject}`,
      topics: [0, 1].map((k) => ({
        id: uid("t"),
        title: k === 0 ? `Talking about ${subject}` : `${subject} — real-life practice`,
        questions: makeQuestions(subject, 3, i + k * 3),
      })),
    }));
    const name = `${subject.replace(/^\w/, (c) => c.toUpperCase())} (${level})`;
    return {
      reply: `Here's a ${n}-lesson course on ${subject} for ${level} learners. Each lesson has 2 topics with 3 speaking questions. You can ask me to change anything, or edit the preview directly.`,
      draft: { id: draft?.id, name, description: `A ${level}-level speaking course on ${subject}.`, lessons },
    };
  }

  const next: CourseDraft = JSON.parse(JSON.stringify(draft));
  let m = lower.match(/add\s+(\d+)\s+(?:more\s+)?questions?\s+(?:to|in)\s+lesson\s+(\d+)/);
  if (m) {
    const count = Number(m[1]);
    const li = Number(m[2]) - 1;
    const lesson = next.lessons[li];
    if (!lesson)
      return { reply: `There's no lesson ${li + 1} yet — the course has ${next.lessons.length} lessons.`, draft };
    const t = lesson.topics[lesson.topics.length - 1];
    t.questions.push(...makeQuestions(t.title.toLowerCase(), count, t.questions.length));
    return {
      reply: `Done — added ${count} question${count > 1 ? "s" : ""} to “${t.title}” in lesson ${li + 1}.`,
      draft: next,
    };
  }
  m = lower.match(/(?:remove|delete)\s+lesson\s+(\d+)/);
  if (m) {
    const li = Number(m[1]) - 1;
    if (!next.lessons[li]) return { reply: `There's no lesson ${li + 1}.`, draft };
    const [removed] = next.lessons.splice(li, 1);
    return { reply: `Removed lesson ${li + 1} (“${removed.title}”).`, draft: next };
  }
  m = p.match(/add\s+(?:a\s+|one\s+more\s+|another\s+)?lesson(?:\s+(?:about|on)\s+(.+))?/i);
  if (m) {
    const subject = (m[1] ?? "review and practice").replace(/[.!]$/, "");
    next.lessons.push({
      id: uid("l"),
      title: subject.replace(/^\w/, (c) => c.toUpperCase()),
      topics: [{ id: uid("t"), title: `Talking about ${subject}`, questions: makeQuestions(subject, 3) }],
    });
    return { reply: `Added lesson ${next.lessons.length}: “${subject}”.`, draft: next };
  }
  m = p.match(/(?:rename|call)\s+(?:the\s+)?course\s+(?:to\s+)?["“]?(.+?)["”]?$/i);
  if (m) {
    next.name = m[1];
    return { reply: `Renamed the course to “${m[1]}”.`, draft: next };
  }
  return {
    reply:
      "I can update the course for you. Try “add 2 more questions to lesson 2”, “add a lesson about salary negotiation”, “remove lesson 3” or “rename course to …”.",
    draft,
  };
}
