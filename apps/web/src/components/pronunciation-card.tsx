"use client";

interface PronWord {
  word: string;
  expected: string;
  said: string;
  ok: boolean;
}

export interface PronunciationResult {
  score: number;
  cefr?: string;
  band?: string;
  summary?: string;
  tips?: string[];
  words?: PronWord[];
  problemWords?: { word: string; expected: string; said: string; wrong: number }[];
}

export function PronunciationCard({ result }: { result: PronunciationResult }) {
  const cefr = result.cefr ?? result.band ?? null;
  const words = result.words ?? [];
  const problems =
    result.problemWords ??
    words
      .filter((w) => !w.ok)
      .slice(0, 6)
      .map((w) => ({ word: w.word, expected: w.expected, said: w.said, wrong: 0 }));
  const tips = result.tips ?? [];

  return (
    <div className="card p-6">
      <header className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold">Pronunciation</h2>
          <p className="text-xs text-ink-faint">Estimate, not an official score</p>
          <div className="mt-1">
            <p className="text-3xl font-bold text-brand-600">{result.score}%</p>
            {cefr && <p className="text-sm text-ink-faint">CEFR: {cefr}</p>}
          </div>
        </div>
        {result.summary && <p className="max-w-md text-sm text-ink-soft">{result.summary}</p>}
      </header>

      {problems.length > 0 && (
        <div className="mt-6 border-t border-line pt-6">
          <p className="text-[11px] uppercase text-ink-faint">Words to practise</p>
          <ul className="mt-2 space-y-2 text-[13px]">
            {problems.map((p, i) => (
              <li key={`${p.word}-${i}`} className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-semibold text-ink">{p.word}</span>
                <span className="font-mono text-[12px] text-ink-soft">/{p.expected}/</span>
                <span className="text-[12px] text-rose-600">you said /{p.said || "…"}/</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tips.length > 0 && (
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

      {words.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-[11px] uppercase text-ink-faint">Your words</p>
          <p className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
            {words.map((w, i) => (
              <span
                key={`${w.word}-${i}`}
                className={
                  w.ok
                    ? "rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700"
                    : "rounded bg-rose-50 px-1.5 py-0.5 text-rose-700"
                }
              >
                {w.word}
              </span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
