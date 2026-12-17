// Speech Analyzer: the real API (apps/api/src/modules/speech-analyzer) or the mock.
// Off by default. Put NEXT_PUBLIC_SPEECH_API=real in .env.local to use the API.
// Needs the API, the AI service and LanguageTool running (see docs in the API folder).
// The API knows the learner from the login cookie, so the browser must reach it from the same site:
// through the web app's /api proxy (the default). NEXT_PUBLIC_API_URL is not used here on purpose: it is
// another site (localhost:4000), where the cookie is not sent.
import type { Recording, Report } from "./types";

export const SPEECH_REAL = process.env.NEXT_PUBLIC_SPEECH_API === "real";

const API = process.env.NEXT_PUBLIC_SPEECH_API_URL ?? "/api";

/** Ask the API this often, and stop waiting after this long (the AI works on a long recording for a while). */
export const POLL_MS = 1500;
export const GIVE_UP_MS = 10 * 60 * 1000;

interface SessionAnswer {
  id: string;
  status: "queued" | "processing" | "done" | "failed";
  errorMessage: string | null;
  report?: Report;
}

async function call(path: string, init?: RequestInit): Promise<SessionAnswer> {
  const res = await fetch(`${API}${path}`, { cache: "no-store", credentials: "include", ...init }).catch(() => null);
  if (!res) throw new Error("Couldn't reach the server. Is the API running?");
  if (res.status === 401) throw new Error("Please log in again to analyse your speech.");
  if (!res.ok) {
    // Nest answers { message }, the login part answers { error: { message } }.
    const data = (await res.json().catch(() => null)) as {
      message?: string | string[];
      error?: { message?: string };
    } | null;
    const text = data?.message ?? data?.error?.message;
    throw new Error((Array.isArray(text) ? text.join(" ") : text) ?? "Something went wrong. Please try again.");
  }
  return (await res.json()) as SessionAnswer;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The analysis of a saved session failed. The API still has the recording, so the page can ask it to
 * try again with retryToApi (no new upload).
 */
export class SpeechSessionFailed extends Error {
  constructor(
    message: string,
    readonly sessionId: string,
  ) {
    super(message);
    this.name = "SpeechSessionFailed";
  }
}

/**
 * Upload the recording, wait until the analysis is done and return the report.
 * Throws the reason when the analysis fails, so the page can show it.
 */
export async function submitToApi(input: { speechTopicId: string; recording: Recording }): Promise<Report> {
  const { recording } = input;
  if (!recording.url) throw new Error("There's no audio to analyse. Please record your answer first.");

  let blob: Blob;
  try {
    blob = await fetch(recording.url).then((r) => r.blob());
  } catch {
    throw new Error("We couldn't read your recording. Please record it again.");
  }

  const form = new FormData();
  form.append("audio", blob, "recording.webm");
  form.append("speechTopicId", input.speechTopicId);
  form.append("durationSec", String(Math.round(recording.durationSec)));
  const started = await call("/speech/sessions", { method: "POST", body: form });

  return waitForReport(started, recording);
}

/** Ask the API to analyse a failed session again with the recording it already has, then wait for the report. */
export async function retryToApi(input: { sessionId: string; recording: Recording }): Promise<Report> {
  const started = await call(`/speech/sessions/${input.sessionId}/retry`, { method: "POST" });
  return waitForReport(started, input.recording);
}

async function waitForReport(started: SessionAnswer, recording: Recording): Promise<Report> {
  const deadline = Date.now() + GIVE_UP_MS;
  let session = started;
  while (session.status !== "done") {
    if (session.status === "failed") {
      throw new SpeechSessionFailed(session.errorMessage ?? "The analysis failed. Please try again.", started.id);
    }
    if (Date.now() > deadline) throw new Error("The analysis is taking too long. Please try again.");
    await wait(POLL_MS);
    session = await call(`/speech/sessions/${started.id}`);
  }

  if (!session.report) throw new Error("The analysis finished, but the report is missing. Please try again.");
  // The recording stays in the browser, so the report page can play it.
  return { ...session.report, audio: { url: recording.url, durationSec: recording.durationSec } };
}
