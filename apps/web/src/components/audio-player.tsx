"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuPause, LuPlay } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/level";
import { hasSound, takeOver } from "@/lib/playback";

/**
 * Compact audio player. `url` may be null for demo recordings / seed data —
 * then it shows a static waveform with the duration and a disabled play button.
 */
export function AudioPlayer({
  url,
  durationSec,
  tone = "light",
  className,
}: {
  url: string | null | undefined;
  durationSec: number;
  tone?: "light" | "onBrand";
  className?: string;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [broken, setBroken] = useState(false);
  const playable = !!url && !broken;
  const pause = useCallback(() => {
    audio.current?.pause();
    setPlaying(false);
  }, []);
  useEffect(() => () => audio.current?.pause(), []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () =>
      setProgress(
        a.duration && isFinite(a.duration) ? a.currentTime / a.duration : a.currentTime / Math.max(1, durationSec),
      );
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
    };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("ended", onEnd);
    };
  }, [url, durationSec]);

  const toggle = () => {
    const a = audio.current;
    if (!a || !playable) return;
    if (playing) return pause();
    takeOver(pause);
    a.play().then(
      () => (hasSound(pause) ? setPlaying(true) : pause()),
      // "AbortError" only means another sound paused this one before it began
      (e: Error) => e.name !== "AbortError" && setBroken(true),
    );
  };

  const bars = 28;
  const onBrand = tone === "onBrand";
  return (
    <div
      className={cn(
        "inline-flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5",
        onBrand ? "bg-white/15" : "bg-canvas ring-1 ring-ink/[0.06]",
        className,
      )}
    >
      {url && <audio ref={audio} src={url} preload="metadata" onError={() => setBroken(true)} />}
      <button
        type="button"
        onClick={toggle}
        disabled={!playable}
        aria-label={playing ? "Pause" : "Play"}
        title={playable ? undefined : "Demo recording — no audio file"}
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full transition",
          onBrand ? "bg-white text-brand-700" : "bg-brand-600 text-white hover:bg-brand-700",
          !playable && "opacity-50",
        )}
      >
        {playing ? <LuPause className="size-3.5" /> : <LuPlay className="ml-0.5 size-3.5" />}
      </button>
      <div className="flex h-6 items-center gap-[2px]" aria-hidden>
        {Array.from({ length: bars }).map((_, i) => {
          const h = 25 + Math.abs(Math.sin(i * 1.7) * 55) + ((i * 13) % 20);
          const active = i / bars < progress;
          return (
            <span
              key={i}
              className={cn(
                "w-[3px] rounded-full transition-colors",
                onBrand ? (active ? "bg-white" : "bg-white/40") : active ? "bg-brand-600" : "bg-ink/20",
              )}
              style={{ height: `${Math.min(100, h)}%` }}
            />
          );
        })}
      </div>
      <span className={cn("text-xs font-semibold tabular-nums", onBrand ? "text-white/90" : "text-ink-soft")}>
        {formatClock(durationSec)}
      </span>
    </div>
  );
}
