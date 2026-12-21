/**
 * Role Play talks to the REAL NestJS backend (`/roleplay/*`) through the Next proxy `/rp-api/*` (see next.config.ts).
 * Switched on with NEXT_PUBLIC_ROLEPLAY_API=real (apps/web/.env.local); off = the demo mock.
 *
 * The backend owns the flow (5 questions, nudges, timing, topic cycle, assessment queue, report).
 * This file only maps its responses onto the page's existing chat shape.
 * TODO(auth): until real login exists, the learner is named in the `x-dev-user-email` header.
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
  };
}

type StartResponse =
  | { status: "ACCEPTED"; session: { id: string; topicTitle: string; question: QuestionView } }
  | { status: "NEEDS_CLARIFICATION"; message: string; suggestions: string[] }
  | { status: "REJECTED"; message: string };

export interface AssessmentResult {
  status: "NOT_FINISHED" | "PENDING" | "READY" | "PARTIAL";
  progress: { finished: number; total: number };
  report?: {
    overall: number | null;
    grammar: { average: number | null };
    relevance: { average: number | null };
    politeness: { average: number | null };
    fluency: { paceWpm: number | null; hints: number; hintList: string[] };
    corrections: { position: number; said: string; corrected: string }[];
    failedTurns: { position: number; reason: string }[];
    notAssessedTurns: { position: number; reason: string }[];
    mock: boolean;
  };
}

const stateKey = (chatId: string) => `speakly.roleplay.state.${chatId}`;
const emailOf = (userId: string): string => {
  const u = getDb().users.find((x) => x.id === userId);
  if (!u) throw new Error("User not found.");
  return u.email;
};
const emailOfChat = (chatId: string): string => emailOf(getDb().chats.find((c) => c.id === chatId)?.userId ?? "");

async function api<T>(email: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/rp-api/${path}`, {
      ...init,
      headers: { "x-dev-user-email": email, ...(init.headers ?? {}) },
    });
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

export async function createRealChat(
  userId: string,
  input: { kind: "custom"; text: string } | { kind: "surprise" },
): Promise<RoleplayChat> {
  const r = await api<StartResponse>(emailOf(userId), "sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: input.kind, topic: input.kind === "custom" ? input.text.trim() : undefined }),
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
  const r = await api<AnswerResponse>(emailOfChat(chatId), `sessions/${chatId}/answers`, {
    method: "POST",
    body: form,
  });

  chat.messages.push({
    id: uid("m"),
    from: "user",
    audioUrl: rec.url,
    durationSec: Math.round(rec.durationSec),
    transcript: transcript || "(no speech recognised)",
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
    // The bonus-question limit was reached: the backend ended the chat.
    chat.autoEnd = true;
    chat.messages.push({
      id: uid("m"),
      from: "ai",
      text: `${r.reaction} Thank you — that's all my questions! Let me put your feedback together.`.trim(),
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
  const r = await api<CheckpointResponse>(emailOfChat(chatId), `sessions/${chatId}/checkpoint`, {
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

/** Ends a chat whose required questions are done, so the backend starts the assessment and the report. */
export async function finishRealChat(chatId: string): Promise<void> {
  await api<unknown>(emailOfChat(chatId), `sessions/${chatId}/finish`, { method: "POST" });
}

/** Grammar / fluency / score of the session from the assessment queue (PENDING until every answer is scored). */
export const fetchAssessment = (chatId: string): Promise<AssessmentResult> =>
  api<AssessmentResult>(emailOfChat(chatId), `sessions/${chatId}/result`);
