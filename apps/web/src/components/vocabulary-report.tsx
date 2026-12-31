"use client";

import { LuMic } from "react-icons/lu";
import { betterSentence, usedInSentence, type VocabularyCheck, type VocabularyItem } from "@/lib/vocabulary-check";
import { AudioPlayer } from "./audio-player";
import { SayIt } from "./grammar-report";

const RED = "rounded bg-rose-50 px-0.5 font-semibold text-rose-700 underline decoration-rose-500 decoration-2";

/** What was said with the words to improve in red, the better words in green, and spoken practice. */
export function VocabularyReport({
  vocabulary,
  audio,
  practise,
}: {
  vocabulary: VocabularyCheck;
  audio?: { url: string | null; durationSec: number } | null;
  practise: boolean;
}) {
  const { items, repeated } = vocabulary;
  return (
    <div className="space-y-5">
      <section className="card p-5">
        <h2 className="text-[15px] font-semibold">What you said</h2>
        <p className="mb-3 text-xs text-ink-faint">
          {items.length === 0 && repeated.length === 0
            ? "No word to improve was found."
            : `${items.length} ${items.length === 1 ? "word" : "words"} to improve, marked in red.`}{" "}
          “Um” and “uh” are left out.
        </p>
        <p className="text-sm leading-7 text-ink">
          <Marked text={vocabulary.text} items={items} />
        </p>
        {!vocabulary.aiChecked && (
          <p className="mt-2 text-xs text-rose-700">
            The AI model could not be reached, so only repeated words were checked. Please try again later.
          </p>
        )}
        {audio && audio.durationSec > 0 && (
          <div className="mt-3">
            <AudioPlayer url={audio.url} durationSec={audio.durationSec} seekable />
          </div>
        )}
      </section>

      {repeated.length > 0 && (
        <section className="card space-y-2 p-5 text-sm">
          <h2 className="text-[15px] font-semibold">Words you repeated</h2>
          {repeated.map((r) => (
            <p key={r.word}>
              <span className="font-semibold text-rose-700">{r.word}</span>
              <span className="text-xs text-ink-faint"> × {r.count}</span>
              {r.better.length > 0 && <span className="font-semibold text-emerald-700"> → {r.better.join(", ")}</span>}
            </p>
          ))}
        </section>
      )}

      {items.map((item) => (
        <ItemCard key={item.offset} item={item} practise={practise} />
      ))}
    </div>
  );
}

function Marked({ text, items }: { text: string; items: VocabularyItem[] }) {
  return (
    <>
      {items.map((item, i) => {
        const previous = items[i - 1];
        return (
          <span key={item.offset}>
            {text.slice(previous ? previous.offset + previous.length : 0, item.offset)}
            <mark className={RED}>{text.slice(item.offset, item.offset + item.length)}</mark>
          </span>
        );
      })}
      {text.slice(items.length ? items[items.length - 1].offset + items[items.length - 1].length : 0)}
    </>
  );
}

function ItemCard({ item, practise }: { item: VocabularyItem; practise: boolean }) {
  const better = betterSentence(item);
  return (
    <section className="card space-y-3 p-5 text-sm">
      <p className="font-semibold">
        <span className="text-rose-700 line-through">{item.said}</span>
        <span className="text-emerald-700"> → {item.better}</span>
      </p>
      {item.why && <p className="text-[13px] text-ink-soft">{item.why}</p>}
      <p>
        <span className="mr-2 text-xs font-semibold text-ink-faint">Better</span>
        <span className="text-emerald-700">{better}</span>
      </p>
      {practise && (
        <div className="space-y-3 rounded-xl border border-dashed border-brand-300 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
            <LuMic className="size-3.5" aria-hidden /> Practise by speaking
          </p>
          <SayIt prompt={`Say the better sentence: “${better}”`} answer={better} />
          <SayIt
            prompt={`Now make your own new sentence with “${item.better}”.`}
            answer=""
            isRight={(heard) => usedInSentence(heard, item.better)}
          />
        </div>
      )}
    </section>
  );
}
