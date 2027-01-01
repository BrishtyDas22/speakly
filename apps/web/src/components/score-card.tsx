import { scaleOf } from "@/lib/scoring";
import { LevelBadge } from "./level-badge";
import { ScoreRing } from "./score-bar";

/** What a score out of 100 means on the three scales. */
export function ScaleLine({ score }: { score: number }) {
  const { cefr, ielts, toefl } = scaleOf(score);
  return (
    <p className="text-sm text-ink-soft">
      CEFR {cefr} · IELTS ≈ {ielts} · TOEFL ≈ {toefl}
      <span className="block text-xs text-ink-faint">Estimated, not an official score.</span>
    </p>
  );
}

export function ScoreCard({ title, score, why }: { title: string; score: number; why?: string[] }) {
  return (
    <section className="card flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
      <ScoreRing value={score} max={100} size={96} stroke={8} label={<span className="text-2xl">{score}</span>} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">
            {title}: {score}/100
          </h2>
          <LevelBadge level={scaleOf(score).cefr} size="sm" />
        </div>
        <ScaleLine score={score} />
        {why && (
          <ul className="text-[13px] text-ink-soft">
            {why.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
