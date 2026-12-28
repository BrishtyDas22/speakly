// Speech Analyzer scoring by the speech assessment service (NEXT_PUBLIC_SPEECH_ASSESSMENT=real). The result is
// kept in this browser next to the report, so the report page can show it.
import type { AssessmentResult } from "./roleplay-api";
import type { Recording } from "./types";
import { toWav } from "./wav";

export const SPEECH_ASSESSMENT_REAL = process.env.NEXT_PUBLIC_SPEECH_ASSESSMENT === "real";

const key = (reportId: string) => `speakly.assessment.${reportId}`;

type Stored = { result: AssessmentResult } | { error: string } | { pendingSince: number };
const GIVE_UP_MS = 10 * 60 * 1000;

const save = (reportId: string, stored: Stored) => window.localStorage.setItem(key(reportId), JSON.stringify(stored));
const failure = (e: unknown): Stored => ({
  error: e instanceof Error ? e.message : "The recording could not be scored.",
});

/**
 * Starts scoring and returns once the audio is read (about a second); the scores arrive later, so the report opens
 * at once. Scoring takes about twice as long as the recording. A failure is saved with the report, never thrown.
 */
export async function startSpeechAssessment(
  reportId: string,
  recording: Recording,
  topic: string,
  questions: string[],
) {
  try {
    if (!recording.url) throw new Error("There is no audio to score.");
    const form = new FormData();
    const audio = await (await fetch(recording.url)).blob();
    form.append("audio", await toWav(audio), "answer.wav"); // now: the recording is gone after leaving the page
    form.append("topic", topic);
    form.append("questions", JSON.stringify(questions));
    save(reportId, { pendingSince: Date.now() });
    void score(reportId, form);
  } catch (e) {
    save(reportId, failure(e));
  }
}

async function score(reportId: string, form: FormData) {
  try {
    // through the web app (next.config.ts), so the login cookie goes with it
    const response = await fetch("/api/speech-assessment", { method: "POST", body: form, credentials: "same-origin" });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        error?: { message?: string };
      } | null;
      throw new Error(body?.error?.message ?? body?.message ?? "The assessment service could not score the recording.");
    }
    const report = (await response.json()) as AssessmentResult["report"];
    save(reportId, { result: { status: "READY", progress: { finished: 1, total: 1 }, report } });
  } catch (e) {
    save(reportId, failure(e));
  }
}

export function hasSpeechAssessment(reportId: string): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(key(reportId)) !== null;
}

export async function loadSpeechAssessment(reportId: string): Promise<AssessmentResult> {
  const stored = JSON.parse(window.localStorage.getItem(key(reportId)) ?? "null") as Stored | null;
  if (!stored) throw new Error("This session has no assessment.");
  if ("error" in stored) throw new Error(stored.error);
  if ("result" in stored) return stored.result;
  // A page reload stops the request, so an old "pending" would otherwise wait for ever.
  if (Date.now() - stored.pendingSince > GIVE_UP_MS) throw new Error("Scoring was interrupted. Please record again.");
  return { status: "PENDING", progress: { finished: 0, total: 1 } };
}
