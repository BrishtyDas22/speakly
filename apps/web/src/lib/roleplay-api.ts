/**
 * Role Play talks to the REAL NestJS backend (`/roleplay/*`) through the Next proxy `/rp-api/*` (see next.config.ts).
 * Switched on with NEXT_PUBLIC_ROLEPLAY_API=real (apps/web/.env.local); off = the demo mock.
 *
 * The backend owns the flow (5 questions, nudges, timing, topic cycle, assessment queue, report).
 * This file only maps its responses onto the page's existing chat shape.
 * The learner is whoever is logged in: the browser sends the session cookie with each request.
 */
import { getDb, saveDb } from "./mock/db";
import { uid } from "./mock/generate";
import type { Recording, RoleplayChat } from "./types";

export const ROLEPLAY_REAL = process.env.NEXT_PUBLIC_ROLEPLAY_API === "real";

const TOTAL_TURNS = 5;

interface QuestionView {
  position: number;
  attempt: number;
  text: string;
  type: "explain" | "short";
  minSeconds: number | null;
}

interface CheckpointView {
  text: string;
  voice: boolean;
}

interface AnswerResponse {
  status: "ACTIVE" | "COMPLETED";
  decision: "NUDGE" | "NEXT" | "COMPLETE" | "CHECKPOINT";
  nudgesLeft?: number;
  turnsCompleted: number;
  reaction: string;
  question?: QuestionView;
  checkpoint?: CheckpointView;
  debug: {
    quality: string;
    durationOk: boolean;
    hasReason: boolean;
    provider: string;
    fallback: boolean;
    durationS: number;
    /** The answer as our own model heard it, when live transcription is on. */
    transcript?: string;
  };
}

/** A Surprise Me topic the AI suggests before the chat starts. */
export interface OfferedTopic {
  id: string;
  title: string;
  situation: string;
  aiRole: string;
  userRole: string;
}

/** The first topic to suggest plus the ones the learner can switch to (at most 5 switches). */
export interface TopicOffer {
  offerId: string;
  topics: OfferedTopic[];
}

/** How a chat is started: a learner's own topic, or Surprise Me (with the topic picked from an offer, if any). */
export type StartInput = { kind: "custom"; text: string } | { kind: "surprise"; offerId?: string; topicId?: string };

type StartResponse =
  | { status: "ACCEPTED"; session: { id: string; topicTitle: string; question: QuestionView } }
  | { status: "NEEDS_CLARIFICATION"; message: string; suggestions: string[] }
  | { status: "REJECTED"; message: string };

/** Pace and long pauses of the session (not confidence). */
export interface DeliveryReport {
  score: number | null;
  paceWpm: number | null;
  paceScore: number | null;
  paceFromAudio: boolean;
  /** Missing in reports built before the cut-off was recorded (one second, 2 a minute). */
  longPauseSeconds?: number;
  pauseAllowance?: number;
  pausesPerMinute: number | null;
  longPauses: number | null;
  longestPauseSeconds: number | null;
  pauseScore: number | null;
  fillersHeard: number;
  fillersFromModel?: boolean;
}

export interface FlaggedWord {
  word: string;
  ipa: string | null;
  attemptId?: string;
  start?: number;
  end?: number;
}

export interface GrammarEdit {
  said: string;
  fixed: string;
  at: number;
  kind: "change" | "remove" | "add";
}

export interface AssessmentResult {
  status: "NOT_FINISHED" | "PENDING" | "READY" | "PARTIAL";
  progress: { finished: number; total: number };
  sessionStatus?: string;
  report?: {
    overall: number | null;
    grammar: { average: number | null; offTopic?: number[]; short?: number[] };
    relevance: { average: number | null };
    politeness: { average: number | null; listeners?: string[]; casual?: boolean };
    fluency: { paceWpm: number | null; hints: number; hintList: string[] };
    delivery?: "NOT_AVAILABLE" | DeliveryReport;
    pronunciation?: "NOT_AVAILABLE" | { average: number | null; weakWords: string[]; flaggedWords: FlaggedWord[] };
    vocabulary?:
      | "NOT_AVAILABLE"
      | {
          varietyPer50: number | null;
          overused: (string | { word: string })[];
          repeated: (string | { word: string })[];
          frequent?: { word: string; count: number; answers: number }[];
          words?: RepeatedWord[];
          phrases?: RepeatedWord[];
        };
    tone?: "NOT_AVAILABLE" | { label: string; energeticShare: number | null };
    directCommands?: string[];
    informalWords?: string[];
    corrections: { position: number; said: string; corrected: string; edits?: GrammarEdit[]; lesson?: GrammarLesson }[];
    pronunciationNote?: string;
    turns?: {
      position: number;
      question: string;
      relevance: number | null;
      relevanceLabel: string | null;
      answer?: string;
      sentences?: { sentence: string; attemptId?: string; start?: number; end?: number }[];
      hint?: string | null;
      gaps?: { point: string; tip: string }[];
      feedback?: { shortfall: string; improve: string; example?: string };
      /** Politeness judged in context; only when the API has it switched on. */
      register?: {
        linguistic_formality_score: number;
        contextual_appropriateness_score: number;
        previous_turn_tone: string;
        detected_strategies: { bucket: string; kind: string; text: string }[];
        flagged_spans: { text: string; issue: string; severity: string; rewrite: string }[];
        fairness_note: string;
      };
    }[];
    failedTurns: { position: number; reason: string }[];
    notAssessedTurns: { position: number; reason: string }[];
    mock: boolean;
  };
}

const stateKey = (chatId: string) => `speakly.roleplay.state.${chatId}`;

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/rp-api/${path}`, { ...init, credentials: "same-origin" });
  } catch {
    throw new Error("Can't reach the Role Play backend. Is it running on port 4000?");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message ?? "The Role Play backend returned an error.");
  return json as T;
}

const stageOf = (position: number) =>
  position <= 2 ? "warm-up" : position > TOTAL_TURNS ? "bonus" : position === TOTAL_TURNS ? "ending" : "explanation";
const questionDebug = (q: QuestionView) =>
  (q.position > TOTAL_TURNS ? `Bonus ${q.position - TOTAL_TURNS}` : `Q${q.position}/${TOTAL_TURNS}`) +
  ` · ${stageOf(q.position)} · ${q.type}` +
  (q.minSeconds ? ` · needs ${q.minSeconds}s + a reason` : "") +
  (q.attempt > 1 ? ` · nudge ${q.attempt - 1}/2` : "");

export async function fetchRealTopicOffer(): Promise<TopicOffer> {
  return api<TopicOffer>("topic-offers", { method: "POST" });
}

export async function createRealChat(userId: string, input: StartInput): Promise<RoleplayChat> {
  const r = await api<StartResponse>("sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      input.kind === "custom"
        ? { mode: "custom", topic: input.text.trim() }
        : { mode: "surprise", offerId: input.offerId, topicId: input.topicId },
    ),
  });
  if (r.status === "NEEDS_CLARIFICATION") {
    const tips = r.suggestions?.length ? ` Try: ${r.suggestions.join(" · ")}` : "";
    throw new Error(`${r.message}${tips}`);
  }
  if (r.status === "REJECTED") throw new Error(r.message);

  const { id, topicTitle, question: q } = r.session;
  const chat: RoleplayChat = {
    id,
    userId,
    scenario: topicTitle,
    mode: input.kind,
    createdAt: new Date().toISOString(),
    questions: [q.text, ...Array(TOTAL_TURNS - 1).fill("")],
    sampleAnswers: Array(TOTAL_TURNS).fill(""),
    answeredCount: 0,
    ended: false,
    messages: [{ id: uid("m"), from: "ai", text: q.text, questionIndex: 0, debug: questionDebug(q) }],
  };
  getDb().chats.push(chat);
  saveDb();
  localStorage.setItem(stateKey(id), JSON.stringify({ position: q.position, attempt: q.attempt }));
  return chat;
}

/** How each of the learner's recent chats was started, from the server's chat list. Only for the page's chat list. */
export async function realChatModes(): Promise<Record<string, "custom" | "surprise">> {
  const rows = await api<{ id: string; mode: string }[]>("sessions");
  return Object.fromEntries(
    rows
      .filter((r) => r.mode === "custom" || r.mode === "surprise")
      .map((r) => [r.id, r.mode as "custom" | "surprise"]),
  );
}

export async function answerRealChat(chatId: string, rec: Recording): Promise<RoleplayChat> {
  const chat = getDb().chats.find((x) => x.id === chatId);
  if (!chat || chat.ended) throw new Error("This chat has already ended.");
  const st = JSON.parse(localStorage.getItem(stateKey(chatId)) ?? "null") as {
    position: number;
    attempt: number;
  } | null;
  if (!st) throw new Error("This chat was started before the backend was connected. Please start a new chat.");

  const transcript = (rec.transcript ?? "").trim();
  const form = new FormData();
  form.set("position", String(st.position));
  form.set("attempt", String(st.attempt));
  form.set("transcript", transcript);
  form.set("durationMs", String(Math.round(rec.durationSec * 1000)));
  if (rec.url) {
    const blob = await (await fetch(rec.url)).blob();
    form.set("audio", blob, "answer.webm");
  }
  const r = await api<AnswerResponse>(`sessions/${chatId}/answers`, {
    method: "POST",
    body: form,
  });

  chat.messages.push({
    id: uid("m"),
    from: "user",
    audioUrl: rec.url,
    durationSec: Math.round(rec.durationSec),
    transcript: r.debug.transcript || transcript || "(no speech recognised)",
    questionIndex: st.position - 1,
  });
  const d = r.debug;
  const verdict =
    `${r.decision.toLowerCase()} · ${d.quality} · time ${d.durationOk ? "ok" : "too short"}` +
    ` · reason ${d.hasReason ? "yes" : "no"} · ${d.provider}${d.fallback ? " · FALLBACK" : ""}`;

  if (r.decision === "CHECKPOINT" && r.checkpoint) {
    // The 5 required questions are done. The chat stays open: the learner chooses to continue or end.
    chat.answeredCount = TOTAL_TURNS;
    chat.phase = "checkpoint";
    chat.checkpointVoice = r.checkpoint.voice;
    chat.messages.push({
      id: uid("m"),
      from: "ai",
      text: `${r.reaction} ${r.checkpoint.text}`.trim(),
      debug: `${verdict} · required questions done`,
    });
  } else if (r.question) {
    const q = r.question;
    chat.messages.push({
      id: uid("m"),
      from: "ai",
      text: `${r.reaction} ${q.text}`.trim(),
      questionIndex: q.position - 1,
      debug: `${verdict}\n${questionDebug(q)}`,
    });
    if (q.position > TOTAL_TURNS) {
      chat.bonusCount = q.position - TOTAL_TURNS;
    } else if (r.decision === "NEXT") {
      chat.answeredCount = q.position - 1;
      chat.questions[q.position - 1] = q.text;
    }
    localStorage.setItem(stateKey(chatId), JSON.stringify({ position: q.position, attempt: q.attempt }));
  } else {
    // The backend ended the chat: the learner asked to, or the bonus-question limit was reached.
    chat.autoEnd = true;
    chat.messages.push({
      id: uid("m"),
      from: "ai",
      text:
        d.provider === "end request"
          ? r.turnsCompleted > 0
            ? "Okay, let's stop here. Let me put your feedback together."
            : "Okay, let's stop here."
          : `${r.reaction} Thank you — that's all my questions! Let me put your feedback together.`.trim(),
      debug: `${verdict} · session complete`,
    });
  }
  saveDb();
  return JSON.parse(JSON.stringify(chat)) as RoleplayChat;
}

interface CheckpointResponse {
  status: "ACTIVE" | "COMPLETED";
  decision: "CONTINUE" | "END" | "UNCLEAR";
  reaction: string;
  question?: QuestionView;
  checkpoint?: CheckpointView;
}

/** The learner's choice at the checkpoint: by button (`choice`) or by voice (`rec` with its transcript). */
export async function checkpointRealChat(
  chatId: string,
  input: { choice: "continue" | "end" } | { rec: Recording },
): Promise<RoleplayChat> {
  const chat = getDb().chats.find((x) => x.id === chatId);
  if (!chat || chat.ended) throw new Error("This chat has already ended.");
  const choice = "choice" in input ? input.choice : undefined;
  const transcript = "rec" in input ? (input.rec.transcript ?? "").trim() : "";
  const r = await api<CheckpointResponse>(`sessions/${chatId}/checkpoint`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ choice, transcript }),
  });

  if ("rec" in input) {
    chat.messages.push({
      id: uid("m"),
      from: "user",
      audioUrl: input.rec.url,
      durationSec: Math.round(input.rec.durationSec),
      transcript: transcript || "(no speech recognised)",
    });
  } else {
    chat.messages.push({
      id: uid("m"),
      from: "user",
      kind: "choice",
      transcript: input.choice === "continue" ? "Continue" : "End chat",
    });
  }

  if (r.decision === "CONTINUE" && r.question) {
    const q = r.question;
    chat.phase = "extended";
    chat.checkpointVoice = undefined;
    chat.bonusCount = q.position - TOTAL_TURNS;
    chat.messages.push({
      id: uid("m"),
      from: "ai",
      text: `${r.reaction} ${q.text}`.trim(),
      questionIndex: q.position - 1,
      debug: questionDebug(q),
    });
    localStorage.setItem(stateKey(chatId), JSON.stringify({ position: q.position, attempt: q.attempt }));
  } else if (r.decision === "UNCLEAR" && r.checkpoint) {
    chat.checkpointVoice = r.checkpoint.voice;
    chat.messages.push({ id: uid("m"), from: "ai", text: r.checkpoint.text, debug: "checkpoint · not understood" });
  } else {
    chat.autoEnd = true;
    chat.messages.push({ id: uid("m"), from: "ai", text: r.reaction, debug: "checkpoint · end" });
  }
  saveDb();
  return JSON.parse(JSON.stringify(chat)) as RoleplayChat;
}

/** Ends a chat early. The server builds a report when at least two answers can be scored. */
export async function abandonRealChat(chatId: string): Promise<void> {
  await api<unknown>(`sessions/${chatId}/abandon`, { method: "POST" });
}

/** The server's state of a chat: "active" while it still takes answers. */
export const realSessionStatus = async (chatId: string): Promise<string | undefined> =>
  (await api<AssessmentResult>(`sessions/${chatId}/result`)).sessionStatus;

/** Ends a chat whose required questions are done, so the backend starts the assessment and the report. */
export async function finishRealChat(chatId: string): Promise<void> {
  await api<unknown>(`sessions/${chatId}/finish`, { method: "POST" });
}

export interface GrammarLesson {
  better?: string;
  note?: string;
  rule: string;
  explanation: string;
  examples: string[];
  drills: { sentence: string; answer: string; hint: string }[];
}

export interface RepeatedWord {
  word: string;
  count: number;
  answers: number;
  uses: { position: number; sentence: string; attemptId?: string; start?: number; end?: number }[];
  alternatives: { word: string; example: string }[];
}

export interface WordInfo {
  word: string;
  say: string;
  meaning: string;
  example: string;
}

/** How to say one word and what it means, for the pop-up. */
export const lookUpWord = (chatId: string, word: string): Promise<WordInfo> =>
  api<WordInfo>(`words/${encodeURIComponent(word)}`, { method: "POST" });

export interface SavedRetry {
  id: number;
  position: number;
  createdAt: string;
  transcript: string;
  fillers?: number;
}

/** Practice attempts saved for one chat, oldest first. */
export const listRetries = (chatId: string): Promise<SavedRetry[]> => api(`sessions/${chatId}/retries`);

/** Practice: how many fillers a fresh recording of an answer has. It is saved, but nothing is scored. */
export const saveRetry = (chatId: string, position: number, wav: Blob): Promise<SavedRetry> => {
  const form = new FormData();
  form.set("position", String(position));
  form.set("audio", wav, "retry.wav");
  return api(`sessions/${chatId}/retries`, { method: "POST", body: form });
};

export async function fetchRetryAudio(chatId: string, id: number): Promise<ArrayBuffer> {
  const res = await fetch(`/rp-api/sessions/${chatId}/retries/${id}/audio`);
  if (!res.ok) throw new Error("Could not load your recording.");
  return res.arrayBuffer();
}

/** The learner's own recording of one answer (only its owner can fetch it). */
export async function fetchAttemptAudio(chatId: string, attemptId: string): Promise<ArrayBuffer> {
  const res = await fetch(`/rp-api/attempts/${attemptId}/audio`);
  if (!res.ok) throw new Error("Could not load your recording.");
  return res.arrayBuffer();
}

/** Grammar / fluency / score of the session from the assessment queue (PENDING until every answer is scored). */
export const fetchAssessment = async (chatId: string): Promise<AssessmentResult> => {
  const result = await api<AssessmentResult>(`sessions/${chatId}/result`);
  // text the model could not write earlier is asked for again; it shows the next time the report is opened
  if (result.report) void api(`sessions/${chatId}/result/refresh`, { method: "POST" }).catch(() => undefined);
  return result;
};
