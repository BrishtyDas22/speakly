"use client";

import { useState } from "react";
import { LuMic, LuVolume2 } from "react-icons/lu";
import { easySpelling } from "@/lib/easy-spelling";
import { WordPractice } from "./word-practice";

interface ProblemWord {
  word: string;
  expected: string;
  said: string;
  wrong: number;
  // Missing in reports saved before this help was added.
  expectedEasy?: string;
  saidEasy?: string;
  advice?: string[];
  start?: number;
  end?: number;
}

/** Play one word of the recording. Decoding the file first makes the cut exact. */
async function playPart(url: string, start: number, end: number) {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => void context.close();
    const from = Math.max(0, start - 0.1);
    source.start(0, from, end + 0.15 - from);
  } catch {
    void context.close(); // the recording is gone, for example after a page reload
  }
}

/** The browser's own English voice says the word. */
function sayWord(word: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const speech = new SpeechSynthesisUtterance(word);
  speech.lang = "en-US";
  speech.rate = 0.8;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}

const listenButton =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-ink/10 hover:bg-canvas";

function Sound({ label, easy, ipa, tone }: { label: string; easy?: string; ipa: string; tone: string }) {
  return (
    <div className="rounded-lg bg-canvas px-3 py-2">
      <p className="text-[11px] uppercase text-ink-faint">{label}</p>
      <p className={`text-lg font-semibold ${tone}`}>{(easy ?? easySpelling(ipa)) || "not heard"}</p>
      <p className="font-mono text-[12px] text-ink-soft">IPA: {ipa ? `/${ipa}/` : "—"}</p>
    </div>
  );
}

interface PronWord {
  word: string;
  expected: string;
  said: string;
  ok: boolean;
  // Missing in older reports.
  close?: boolean;
  expectedEasy?: string;
  saidEasy?: string;
  advice?: string[];
  start?: number;
  end?: number;
}

/** Green: every sound matched. Amber: one sound differs. Red: more than that. */
const WORD_TONES = {
  ok: { label: "Correct", className: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  close: { label: "Almost (one sound differs)", className: "bg-amber-50 text-amber-800", dot: "bg-amber-400" },
  wrong: { label: "Practise this", className: "bg-rose-50 text-rose-700", dot: "bg-rose-500" },
};

const toneOf = (w: PronWord) => WORD_TONES[w.ok ? "ok" : w.close ? "close" : "wrong"];

function WordHelp({
  word,
  audioUrl,
  practise,
}: {
  word: PronWord | ProblemWord;
  audioUrl?: string | null;
  practise: boolean;
}) {
  const { start, end } = word;
  return (
    <div className="rounded-xl p-4 ring-1 ring-ink/[0.06]">
      <p className="text-lg font-bold text-ink">{word.word}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Sound label="Say it like this" easy={word.expectedEasy} ipa={word.expected} tone="text-emerald-700" />
        <Sound label="We heard" easy={word.saidEasy} ipa={word.said} tone="text-rose-700" />
      </div>
      {word.advice?.map((line) => (
        <p key={line} className="mt-2 text-[13px] text-ink-soft">
          {line}
        </p>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        {audioUrl && start !== undefined && end !== undefined && (
          <button type="button" className={listenButton} onClick={() => void playPart(audioUrl, start, end)}>
            <LuMic className="size-3.5" /> Hear what you said
          </button>
        )}
        <button type="button" className={listenButton} onClick={() => sayWord(word.word)}>
          <LuVolume2 className="size-3.5 text-brand-600" /> Hear it correctly
        </button>
      </div>
      {practise && <WordPractice word={word.word} />}
    </div>
  );
}

export interface PronunciationResult {
  score: number;
  cefr?: string;
  band?: string;
  summary?: string;
  tips?: string[];
  words?: PronWord[];
  problemWords?: ProblemWord[];
}

export function PronunciationCard({
  result,
  audioUrl,
  practise = true,
}: {
  result: PronunciationResult;
  audioUrl?: string | null;
  practise?: boolean;
}) {
  const cefr = result.cefr ?? result.band ?? null;
  const words = result.words ?? [];
  const [selected, setSelected] = useState<number | null>(null);
  const chosen = selected === null ? undefined : words[selected];
  const problems: ProblemWord[] =
    result.problemWords ??
    words
      .filter((w) => !w.ok)
      .slice(0, 6)
      .map((w) => ({ word: w.word, expected: w.expected, said: w.said, wrong: 0 }));
  // Each word carries its own advice; the general list is only for older reports.
  const tips = problems.some((p) => p.advice?.length) ? [] : (result.tips ?? []);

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
          <ul className="mt-2 space-y-3">
            {problems.map((p, i) => (
              <li key={`${p.word}-${i}`}>
                <WordHelp word={p} audioUrl={audioUrl} practise={practise} />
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
          <div className="mt-3 mb-6 rounded-xl bg-canvas px-4 py-3">
            <ul className="flex flex-wrap gap-x-8 gap-y-2 text-[13px] text-ink">
              {Object.values(WORD_TONES).map((t) => (
                <li key={t.label} className="flex items-center gap-2">
                  <span aria-hidden className={`size-3 rounded-full ${t.dot}`} />
                  {t.label}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-faint">Click a word to hear it and practise saying it.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[13px]">
            {words.map((w, i) => (
              <button
                key={`${w.word}-${i}`}
                type="button"
                aria-pressed={selected === i}
                onClick={() => setSelected(selected === i ? null : i)}
                className={`rounded px-1.5 py-0.5 ${toneOf(w).className} ${selected === i ? "ring-2 ring-brand-600" : ""}`}
              >
                {w.word}
              </button>
            ))}
          </div>
          {chosen && (
            /* The details open under all the words, so bring them into view. */
            <div className="mt-3" ref={(el) => el?.scrollIntoView({ behavior: "smooth", block: "nearest" })}>
              <WordHelp key={selected} word={chosen} audioUrl={audioUrl} practise={practise} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
