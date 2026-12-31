/**
 * Speech Analyzer reports live in the database. The browser keeps a copy (the same store as the demo data),
 * so the dashboard, profile and report pages read them the same way as before.
 */
import { api } from "./api";
import { getDb, saveDb } from "./mock/db";
import type { Report } from "./types";

/** Sends one report and its recording. Returns false when it could not be saved. */
export async function saveReport(report: Report): Promise<boolean> {
  try {
    const form = new FormData();
    form.append("report", JSON.stringify(report));
    const url = report.audio?.url;
    if (url?.startsWith("blob:")) {
      // The recording is gone after a page reload; the report is still worth saving.
      const blob = await fetch(url)
        .then((r) => r.blob())
        .catch(() => null);
      if (blob) form.append("audio", blob, "recording.webm");
    }
    const res = await fetch("/api/speech/reports", { method: "POST", body: form, credentials: "same-origin" });
    if (!res.ok) return false;
    const saved = (await res.json()) as Report;
    report.audio = saved.audio?.url ? saved.audio : report.audio;
    return true;
  } catch {
    return false;
  }
}

/** Server copies win; what the server does not have (yet) is kept: a coaching result, the grammar and vocabulary results. */
export function mergeReports(local: Report[], remote: Report[]): Report[] {
  const merged = new Map(local.map((r) => [r.id, r]));
  for (const r of remote) {
    const own = merged.get(r.id);
    merged.set(r.id, {
      ...r,
      coaching: r.coaching ?? own?.coaching,
      ...(own?.grammar && { grammar: own.grammar }),
      ...(own?.vocabulary && { vocabulary: own.vocabulary }),
    });
  }
  return [...merged.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Gets the learner's reports from the database and tries again to save the ones that failed before. */
export async function syncReports(userId?: string): Promise<void> {
  try {
    for (const report of getDb().reports.filter((r) => r.unsaved && (!userId || r.userId === userId))) {
      if (await saveReport(report)) delete report.unsaved;
    }
    const remote = await api<Report[]>("/speech/reports");
    if (!Array.isArray(remote)) return;
    const db = getDb();
    db.reports = mergeReports(db.reports, remote);
    saveDb();
  } catch {
    // Not signed in or the server is off: show what the browser already has.
  }
}

export function saveCoaching(reportId: string, coaching: Report["coaching"]): void {
  void api(`/speech/reports/${reportId}/coaching`, { method: "PATCH", body: { coaching } }).catch(() => {});
}
