import { LuGauge, LuLightbulb, LuPause, LuTimer } from "react-icons/lu";
import type { IconType } from "react-icons";
import type { DeliveryReport } from "@/lib/roleplay-api";
import { cn } from "@/lib/cn";
import { levelOf, type Skill } from "./skill-cards";
import { Tip } from "./tip";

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

/** One of the two measurements behind the delivery score. */
function Measure({
  Icon,
  title,
  value,
  score,
  note,
}: {
  Icon: IconType;
  title: string;
  value: string;
  score: number | null;
  note: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-white p-3 shadow-soft">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-faint uppercase">
        <Icon className="size-3.5" aria-hidden /> {title}
      </p>
      <p className="mt-1 font-display text-xl font-semibold text-ink tabular-nums">{value}</p>
      {score !== null && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/[0.07]" aria-hidden>
          <div className={cn("h-full rounded-full", levelOf(score).bar)} style={{ width: `${score}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-ink-soft">{note}</p>
    </div>
  );
}

/** How the answers were delivered: pace and long pauses. It describes delivery, not how confident the learner felt. */
export function deliverySkill(d: DeliveryReport, tone: string | undefined, hints: string[]): Skill {
  return {
    label: "Delivery",
    icon: LuTimer,
    value: d.score,
    hint: "Your pace and pauses",
    detail: (
      <>
        {d.score !== null && (
          <Tip tone="brand" Icon={LuLightbulb} title="How it went">
            {verdict(d.score)}
          </Tip>
        )}
        <div className="grid gap-2.5 sm:grid-cols-2">
          {d.paceWpm !== null && d.paceScore !== null && (
            <Measure
              Icon={LuGauge}
              title="Pace"
              value={`${d.paceWpm} words/min`}
              score={d.paceScore}
              note={
                d.paceFromAudio
                  ? `${paceNote(d.paceWpm)} Estimated from the audio, because some words were missed.`
                  : paceNote(d.paceWpm)
              }
            />
          )}
          {d.pausesPerMinute !== null && d.pauseScore !== null ? (
            <Measure
              Icon={LuPause}
              title="Long pauses"
              value={`${d.pausesPerMinute} per min`}
              score={d.pauseScore}
              note={
                d.longPauses
                  ? `${d.longPauses} pause${d.longPauses === 1 ? "" : "s"} of ${d.longPauseSeconds ?? 1} s or more, the longest ${d.longestPauseSeconds} s. Up to ${d.pauseAllowance ?? 2} a minute is normal.`
                  : `No pause of ${d.longPauseSeconds ?? 1} s or more.`
              }
            />
          ) : (
            <Measure
              Icon={LuPause}
              title="Long pauses"
              value="–"
              score={null}
              note="Could not be measured (too much background noise)."
            />
          )}
        </div>
        {tone && (
          <p className="text-[13px] text-ink">
            Your voice sounded <span className="font-semibold">{tone}</span> overall.
          </p>
        )}
        {hints.map((h) => (
          <Tip key={h} tone="amber" Icon={LuLightbulb} title="Tip">
            {h}
          </Tip>
        ))}
        <p className="text-[11px] text-ink-faint">
          Measured from your pace and pauses. It describes how your answers were delivered, not how confident you felt.
        </p>
      </>
    ),
  };
}
