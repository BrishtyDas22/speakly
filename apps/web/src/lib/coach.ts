/*
 * Fluency coaching: starts the job on the server, polls it, and saves the result in the report.
 * The job runs once per report, even if the report page is opened again while it is running.
 */
import { groupIntoLines } from "@/components/timed-transcript";
import { api } from "./api";
import { saveCoaching } from "./report-sync";
import { getDb, saveDb } from "./mock/db";
import type { FluencyCoaching, Report } from "./types";

export interface CoachState extends FluencyCoaching {
  status: "running" | "done" | "failed";
  error: string | null;
}

const POLL_MS = 3000;
const GIVE_UP_MS = 6 * 60_000;
const FAILED = "Personal coaching is not available right now.";

const jobs = new Map<string, { state: CoachState; listeners: Set<(s: CoachState) => void> }>();

export function coachRequest(report: Report) {
  return {
    // One line per sentence or pause, so the server can tell the answers apart without punctuation.
    transcript: groupIntoLines(report.timedWords ?? [])
      .map((line) => line.text)
      .join("\n"),
    questions: report.questions.map((q) => q.question),
    level: report.fluency?.feedback?.cefr ?? null,
    details: {
      ...(report.fluency?.details ?? {}),
      ...(report.roleTarget ? { role: report.roleTarget.role } : {}),
    },
  };
}

/** Saved coaching in the current shape, or null when there is none (or it is from an older version). */
export function savedCoaching(report: Report): FluencyCoaching | null {
  const saved = report.coaching;
  if (!saved || saved.answers?.some((a) => typeof a.better !== "string")) return null;
  return saved;
}

/** Which question numbers (1-based) got no answer, and whether that is all of them. */
export function missingAnswers(answered: boolean[] | null | undefined) {
  const numbers = (answered ?? []).flatMap((ok, i) => (ok ? [] : [i + 1]));
  return { numbers, all: !!answered?.length && numbers.length === answered.length };
}

/** Keeps the result only when it is complete, so Retry can fill in what is missing. */
function save(reportId: string, { answered, tips, answers }: FluencyCoaching) {
  const report = getDb().reports.find((r) => r.id === reportId);
  if (!report) return;
  report.coaching = { answered, tips, answers };
  saveDb();
  if (report.type === "speech") saveCoaching(report.id, report.coaching);
}

async function run(report: Report, update: (s: Partial<CoachState>) => void, pollMs: number) {
  try {
    const { jobId } = await api<{ jobId: string }>("/speech/coach", { method: "POST", body: coachRequest(report) });
    const stopAt = Date.now() + GIVE_UP_MS;
    while (Date.now() < stopAt) {
      await new Promise((r) => setTimeout(r, pollMs));
      const job = await api<CoachState>(`/speech/coach/${jobId}`);
      update({ answered: job.answered, tips: job.tips, answers: job.answers });
      if (job.status === "running") continue;
      if (job.status === "done") save(report.id, job);
      return update({ status: job.status, error: job.status === "failed" ? (job.error ?? FAILED) : null });
    }
    update({ status: "failed", error: "The coach took too long to reply." });
  } catch (e) {
    update({ status: "failed", error: e instanceof Error ? e.message : FAILED });
  }
}

/** Calls `onState` with every step. Returns a function that stops listening (the job itself goes on). */
export function watchCoaching(report: Report, onState: (s: CoachState) => void, pollMs = POLL_MS): () => void {
  let job = jobs.get(report.id);
  if (!job || job.state.status === "failed") {
    const created = {
      state: { status: "running", answered: null, tips: null, answers: null, error: null } as CoachState,
      listeners: new Set<(s: CoachState) => void>(),
    };
    job = created;
    jobs.set(report.id, created);
    void run(
      report,
      (patch) => {
        created.state = { ...created.state, ...patch };
        created.listeners.forEach((l) => l(created.state));
      },
      pollMs,
    );
  }
  const { listeners } = job;
  listeners.add(onState);
  onState(job.state);
  return () => void listeners.delete(onState);
}
