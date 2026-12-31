"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { LuPause, LuPlay, LuRotateCcw, LuRotateCw } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/level";
import { hasSound, takeOver } from "@/lib/playback";

/** Seconds the back and forward buttons jump. */
const SKIP_SECONDS = 5;

export interface AudioPlayerHandle {
  /** Jump to this second and play. */
  playFrom: (seconds: number) => void;
  pause: () => void;
}

/**
 * Compact audio player. `url` may be null for demo recordings / seed data —
 * then it shows a static waveform with the duration and a disabled play button.
 * With `seekable` the listener can drag on the waveform and jump back or forward.
 */
export function AudioPlayer({
  url,
  durationSec,
  tone = "light",
  className,
  seekable = false,
  onTimeChange,
  onPlayingChange,
  ref,
}: {
  url: string | null | undefined;
  durationSec: number;
  tone?: "light" | "onBrand";
  className?: string;
  seekable?: boolean;
  onTimeChange?: (seconds: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  ref?: Ref<AudioPlayerHandle>;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [broken, setBroken] = useState(false);
  const playable = !!url && !broken;
  const pause = useCallback(() => {
    audio.current?.pause();
    setPlaying(false);
  }, []);
  useEffect(() => () => audio.current?.pause(), []);
  useEffect(() => onPlayingChange?.(playing), [playing, onPlayingChange]);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () => {
      // Skip the far jump used below to find the length.
      if (a.currentTime > durationSec + 60) return;
      setTime(a.currentTime);
      onTimeChange?.(a.currentTime);
    };
    const onEnd = () => {
      setPlaying(false);
      setTime(0);
      onTimeChange?.(0);
    };
    // A browser recording has no stored length, and then jumping inside it can fail.
    // One jump past the end makes the browser read the length.
    const onLength = () => {
      if (!seekable || a.duration !== Infinity) return;
      a.addEventListener("durationchange", () => (a.currentTime = 0), { once: true });
      a.currentTime = 1e101;
    };
    if (a.readyState >= 1) onLength();
    a.addEventListener("loadedmetadata", onLength);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("loadedmetadata", onLength);
    };
  }, [url, durationSec, seekable, onTimeChange]);

  const length = Math.max(1, durationSec);

  // Only one recording plays at a time on the page.
  const play = () => {
    const a = audio.current;
    if (!a) return;
    takeOver(pause);
    a.play().then(
      () => (hasSound(pause) ? setPlaying(true) : pause()),
      // "AbortError" only means another sound paused this one before it began
      (e: Error) => e.name !== "AbortError" && setBroken(true),
    );
  };

  const seek = (seconds: number) => {
    const a = audio.current;
    if (!a || !playable) return;
    a.currentTime = Math.min(length, Math.max(0, seconds));
    setTime(a.currentTime);
    onTimeChange?.(a.currentTime);
  };

  useImperativeHandle(ref, () => ({
    playFrom: (seconds) => {
      seek(seconds);
      if (playable) play();
    },
    pause,
  }));

  const toggle = () => {
    const a = audio.current;
    if (!a || !playable) return;
    if (playing) return pause();
    play();
  };

  const bars = 28;
  const onBrand = tone === "onBrand";
  const progress = time / length;
  const skip = (seconds: number, label: string, Icon: typeof LuRotateCcw) => (
    <button
      type="button"
      onClick={() => seek((audio.current?.currentTime ?? 0) + seconds)}
      disabled={!playable}
      aria-label={label}
      title={label}
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-ink/5 disabled:opacity-50"
    >
      <Icon className="size-4" />
    </button>
  );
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
      {seekable && skip(-SKIP_SECONDS, `Back ${SKIP_SECONDS} seconds`, LuRotateCcw)}
      <div className="relative flex h-6 items-center gap-[2px]">
        {Array.from({ length: bars }).map((_, i) => {
          const h = 25 + Math.abs(Math.sin(i * 1.7) * 55) + ((i * 13) % 20);
          const active = i / bars < progress;
          return (
            <span
              key={i}
              aria-hidden
              className={cn(
                "w-[3px] rounded-full transition-colors",
                onBrand ? (active ? "bg-white" : "bg-white/40") : active ? "bg-brand-600" : "bg-ink/20",
              )}
              style={{ height: `${Math.min(100, h)}%` }}
            />
          );
        })}
        {seekable && (
          <input
            type="range"
            min={0}
            max={length}
            step={0.1}
            value={Math.min(time, length)}
            onChange={(e) => seek(Number(e.target.value))}
            disabled={!playable}
            aria-label="Position in recording"
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        )}
      </div>
      {seekable && skip(SKIP_SECONDS, `Forward ${SKIP_SECONDS} seconds`, LuRotateCw)}
      <span className={cn("text-xs font-semibold tabular-nums", onBrand ? "text-white/90" : "text-ink-soft")}>
        {seekable && `${formatClock(Math.floor(time))} / `}
        {formatClock(durationSec)}
      </span>
    </div>
  );
}
