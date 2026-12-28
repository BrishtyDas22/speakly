"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuVolume2, LuX } from "react-icons/lu";
import { lookUpWord, type WordInfo } from "@/lib/roleplay-api";
import { speak } from "./report-sections";
import { CanLookUp } from "./words";

interface Open {
  word: string;
  left: number;
  top: number;
}

/** Tapping anything with `data-word` inside opens a card with how to say it and what it means. Without a chat it does nothing. */
export function WordArea({
  chatId,
  className,
  children,
}: {
  chatId?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState<Open | null>(null);

  const tap = (e: React.MouseEvent) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-word]");
    if (!target || !chatId) return;
    e.stopPropagation();
    const box = target.getBoundingClientRect();
    const below = box.bottom + 230 < window.innerHeight;
    setOpen({
      word: target.dataset.word!,
      left: Math.max(8, Math.min(box.left, window.innerWidth - 296)),
      top: below ? box.bottom + 6 : Math.max(8, box.top - 230),
    });
  };

  return (
    <div className={className} onClick={tap}>
      <CanLookUp.Provider value={!!chatId}>{children}</CanLookUp.Provider>
      {open && chatId && <WordCard key={open.word} chatId={chatId} {...open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function WordCard({ chatId, word, left, top, onClose }: Open & { chatId: string; onClose: () => void }) {
  const [info, setInfo] = useState<WordInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop = false;
    lookUpWord(chatId, word).then(
      (r) => !stop && setInfo(r),
      (e: unknown) => !stop && setError(e instanceof Error ? e.message : "The word can't be looked up right now."),
    );
    return () => {
      stop = true;
    };
  }, [chatId, word]);

  // closes on Escape, a tap elsewhere, or scrolling (the card would be left behind the word)
  useEffect(() => {
    const away = (e: Event) => {
      if (!card.current?.contains(e.target as Node)) onClose();
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", away);
    document.addEventListener("scroll", away, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("scroll", away, true);
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  // on the page itself: inside an animated card, "fixed" would be measured from that card
  return createPortal(
    <div
      ref={card}
      role="dialog"
      aria-label={`About the word ${word}`}
      style={{ left, top }}
      className="fixed z-50 w-72 cursor-auto rounded-xl border border-line bg-white p-3 text-left text-[13px] font-normal text-ink not-italic shadow-lg"
    >
      <div className="flex items-center gap-2">
        <span className="text-base font-semibold">{word.toLowerCase()}</span>
        <button
          type="button"
          onClick={() => speak(word)}
          className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs hover:bg-slate-50"
        >
          <LuVolume2 className="size-3" /> Listen
        </button>
        <button type="button" onClick={onClose} aria-label="Close" className="ml-auto text-ink-faint">
          <LuX className="size-4" />
        </button>
      </div>
      {info ? (
        <div className="mt-2 space-y-2">
          {info.say && (
            <p>
              <span className="font-semibold">Say it: </span>
              {info.say}
              <span className="block text-[11px] text-ink-faint">Stress the part in capitals.</span>
            </p>
          )}
          <p>
            <span className="font-semibold">Meaning: </span>
            {info.meaning}
          </p>
          {info.example && <p className="text-ink-soft">“{info.example}”</p>}
        </div>
      ) : (
        <p className="mt-2 text-ink-faint">{error ?? "Looking it up…"}</p>
      )}
    </div>,
    document.body,
  );
}
