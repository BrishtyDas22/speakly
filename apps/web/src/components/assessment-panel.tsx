"use client";

import { useEffect, useState } from "react";
import { fetchAssessment, type AssessmentResult } from "@/lib/roleplay-api";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "–" : String(n));

/** Grammar / fluency / score from the assessment queue (the teammate's model, or the mock). */
export function AssessmentPanel({ chatId }: { chatId: string }) {
  const [res, setRes] = useState<AssessmentResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const r = await fetchAssessment(chatId);
        if (stop) return;
        setRes(r);
        if (r.status === "READY" || r.status === "PARTIAL") return;
      } catch (e) {
        if (stop) return;
        setError(e instanceof Error ? e.message : "Could not load the assessment.");
        return;
      }
      timer = setTimeout(tick, 2500);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [chatId]);

  const box = "rounded-xl border border-line p-4 text-sm";
  if (error) return <div className={box}>{error}</div>;
  if (!res || !res.report) {
    return (
      <div className={box}>Scoring your answers… {res ? `${res.progress.finished}/${res.progress.total}` : ""}</div>
    );
  }
  const r = res.report;
  return (
    <div className={`${box} space-y-3`}>
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold">Assessment {res.status === "PARTIAL" && "(partial)"}</h3>
        {r.mock && <span className="text-xs text-ink-faint">MOCK scores – assessment model not connected</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Overall", r.overall],
          ["Grammar", r.grammar.average],
          ["Relevance", r.relevance.average],
          ["Politeness", r.politeness.average],
          ["Pace (wpm)", r.fluency.paceWpm],
        ].map(([label, v]) => (
          <div key={label as string}>
            <div className="text-xs text-ink-faint">{label}</div>
            <div className="text-xl font-semibold">{fmt(v as number | null)}</div>
          </div>
        ))}
      </div>
      {r.fluency.hintList.length > 0 && (
        <ul className="list-disc pl-5 text-ink-faint">
          {r.fluency.hintList.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      {r.corrections.length > 0 && (
        <div>
          <div className="mb-1 text-xs text-ink-faint">Grammar corrections</div>
          {r.corrections.map((c, i) => (
            <p key={i}>
              <span className="line-through opacity-60">{c.said}</span> → {c.corrected}
            </p>
          ))}
        </div>
      )}
      {[...r.failedTurns, ...r.notAssessedTurns].map((t) => (
        <p key={t.position} className="text-xs text-ink-faint">
          Q{t.position} not scored: {t.reason}
        </p>
      ))}
    </div>
  );
}
