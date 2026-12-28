import { LuTimer } from "react-icons/lu";
import type { DeliveryReport } from "@/lib/roleplay-api";
import { ScoreBar } from "./score-bar";

const paceNote = (wpm: number): string =>
  wpm < 110
    ? "A little slow. Aim for 110 to 160 words a minute."
    : wpm > 160
      ? "A little fast. Aim for 110 to 160 words a minute."
      : "In the comfortable range of 110 to 160 words a minute.";

const verdict = (score: number): string =>
  score >= 75
    ? "Steady and easy to follow. Keep this rhythm."
    : score >= 50
      ? "Understandable, but some hesitation broke the flow."
      : "Hard to follow at this pace or with this many breaks.";

/** How the answers were delivered: pace and long pauses. It describes delivery, not how confident the learner felt. */
export function DeliveryCard({ delivery: d, children }: { delivery: DeliveryReport; children?: React.ReactNode }) {
  return (
    <section className="card animate-rise p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          <LuTimer className="size-4 text-ink-faint" /> Delivery
        </h2>
        {d.score !== null && (
          <div className="text-base font-semibold tabular-nums">
            {d.score}
            <span className="text-xs font-medium text-ink-faint"> / 100</span>
          </div>
        )}
      </div>
      {d.score !== null && <p className="mt-1 text-xs text-ink-soft">{verdict(d.score)}</p>}
      <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {d.paceWpm !== null && d.paceScore !== null && (
          <ScoreBar
            label={`Pace: ${d.paceWpm} words/min`}
            value={d.paceScore}
            max={100}
            hint={
              d.paceFromAudio
                ? `${paceNote(d.paceWpm)} Estimated from the audio, because some words were missed.`
                : paceNote(d.paceWpm)
            }
          />
        )}
        {d.pausesPerMinute !== null && d.pauseScore !== null ? (
          <ScoreBar
            label={`Long pauses: ${d.pausesPerMinute} per min`}
            value={d.pauseScore}
            max={100}
            hint={
              d.longPauses
                ? `${d.longPauses} pause${d.longPauses === 1 ? "" : "s"} of ${d.longPauseSeconds ?? 1} s or more, the longest ${d.longestPauseSeconds} s. Up to ${d.pauseAllowance ?? 2} a minute is normal.`
                : `No pause of ${d.longPauseSeconds ?? 1} s or more.`
            }
          />
        ) : (
          <div className="text-[13px]">
            <span className="font-medium text-ink">Long pauses</span>
            <p className="mt-1 text-xs text-ink-faint">Could not be measured (too much background noise).</p>
          </div>
        )}
      </div>
      {children}
      <p className="mt-3 border-t border-line pt-3 text-[11px] text-ink-faint">
        Measured from your pace and pauses. It describes how your answers were delivered, not how confident you felt.
      </p>
    </section>
  );
}
