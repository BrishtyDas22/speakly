"use client";

import type { FluencyMeasures } from "@/lib/types";

/** Seconds -> m:ss, e.g. 56 -> "0:56", 67 -> "1:07". */
function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatBand(value: number): string {
  return value.toFixed(1);
}

export function FluencyCard({ fluency }: { fluency: FluencyMeasures }) {
  const band = fluency.band;
  const feedback = fluency.feedback;
  const tooShort = band.too_short;

  // CEFR and range come from the server. Old reports without feedback fall back to band +/- 0.5.
  const cefr = feedback?.cefr ?? null;
  const range: [number, number] | null = feedback?.band_range
    ? feedback.band_range
    : tooShort
      ? null
      : [Math.max(0, band.band - 0.5), Math.min(9, band.band + 0.5)];

  const strengths = feedback?.strengths ?? [];
  const weaknesses = feedback?.weaknesses ?? [];
  const tips = feedback?.tips ?? [];
  const evidenceRows = [...(feedback?.evidence ?? [])]
    .sort((a, b) => a.at - b.at)
    .slice(0, 10)
    .map((e, i) => ({ id: `${e.type}-${e.at}-${i}`, time: formatTime(e.at), text: e.text }));

  // Stat boxes
  const fillerEntries = Object.entries(fluency.fillers.counts ?? {});
  const fillerTotal = fluency.fillers.total ?? 0;
  const fillerText =
    fillerTotal === 0
      ? "none"
      : `${fillerEntries
          .slice(0, 3)
          .map(([word, count]) => `${word} ×${count}`)
          .join(", ")} (${fillerTotal} total)`;

  const pauseTotal = fluency.pauses?.total ?? 0;
  const pauseLong = fluency.pauses?.long_total ?? 0;
  const pauseText =
    pauseTotal === 0 ? "none" : `${pauseTotal} pause${pauseTotal !== 1 ? "s" : ""}, ${pauseLong} long`;

  const linkerStrong = fluency.linkers?.total_strong ?? 0;
  const linkerWeak = fluency.linkers?.total_weak ?? 0;
  const linkerText =
    linkerStrong > 0 || linkerWeak > 0
      ? `${linkerStrong} strong${linkerWeak > 0 ? `, ${linkerWeak} basic` : ""}`
      : "none";

  return (
    <div className="card p-6">
      <header className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold">Fluency level (CEFR-aligned)</h2>
          {tooShort ? (
            <p className="mt-1 text-xs text-amber-600">
              Your answer is too short to score. Speak for at least 30 seconds.
            </p>
          ) : (
            <div className="mt-1">
              <p className="text-3xl font-bold text-brand-600">{formatBand(band.band)}</p>
              {cefr && <p className="mb-1 text-sm text-ink-faint">CEFR: {cefr}</p>}
              {range && (
                <p className="text-sm text-ink-faint">
                  Band {formatBand(range[0])}-{formatBand(range[1])}
                </p>
              )}
            </div>
          )}
        </div>

        {!tooShort && feedback?.summary && (
          <p className="max-w-md text-sm text-ink-soft">{feedback.summary}</p>
        )}
      </header>

      {/* Stat boxes */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <p className="text-[11px] text-ink-faint">Pace</p>
          <p className="text-xl font-medium tabular-nums">{fluency.wpm} wpm</p>
          <p className="text-[10px] text-ink-faint sm:mt-1">Aim for 110–160 wpm</p>
        </div>
        <div>
          <p className="text-[11px] text-ink-faint">Pauses</p>
          <p className="text-xl font-medium tabular-nums">{pauseText}</p>
        </div>
        <div>
          <p className="text-[11px] text-ink-faint">Fillers</p>
          <p className="text-xl font-medium tabular-nums">{fillerText}</p>
        </div>
        <div>
          <p className="text-[11px] text-ink-faint">Linkers</p>
          <p className="text-xl font-medium tabular-nums">{linkerText}</p>
        </div>
      </div>

      {/* Too short: one tip only */}
      {tooShort && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm text-ink-faint">{tips[0] ?? "Answer each question with 3-4 sentences."}</p>
        </div>
      )}

      {/* Strengths and weaknesses */}
      {!tooShort && (strengths.length > 0 || weaknesses.length > 0) && (
        <div className="mt-6 border-t border-line pt-6">
          {strengths.length > 0 && (
            <>
              <p className="text-[11px] uppercase text-ink-faint">What went well</p>
              <ul className="mt-2 space-y-1.5 text-[12px] text-emerald-700">
                {strengths.map((s, i) => (
                  <li key={`s-${i}`} className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-emerald-600">✓</span>
                    <span className="flex-1">{s}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {weaknesses.length > 0 && (
            <>
              <p className="mt-4 text-[11px] uppercase text-ink-faint">What to improve</p>
              <ul className="mt-2 space-y-1.5 text-[12px] text-amber-700">
                {weaknesses.map((w, i) => (
                  <li key={`w-${i}`} className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-amber-600">⚠</span>
                    <span className="flex-1">{w}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {/* Tips */}
      {!tooShort && tips.length > 0 && (
        <div className="mt-6 border-t border-line pt-6">
          <p className="text-[11px] uppercase text-ink-faint">How to improve</p>
          <ol className="mt-2 space-y-1 text-[12px] text-ink-soft">
            {tips.map((tip, i) => (
              <li key={`t-${i}`} className="flex items-start gap-2">
                <span className="flex-shrink-0 text-brand-600">{i + 1}.</span>
                <span className="flex-1">{tip}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Evidence */}
      {!tooShort && evidenceRows.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-[11px] uppercase text-ink-faint">Where it happened</p>
          <div className="mt-2 space-y-1 text-[11px] text-ink-soft">
            {evidenceRows.map((row) => (
              <div key={row.id} className="flex items-center gap-2">
                <span className="tabular-nums text-emerald-600">{row.time}</span>
                <span>{row.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}