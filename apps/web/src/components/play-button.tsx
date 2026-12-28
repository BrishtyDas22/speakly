"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuPause, LuPlay } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { hasSound, pauseAll, takeOver } from "@/lib/playback";

type State = "idle" | "loading" | "playing" | "paused" | "failed";

/** Play and pause on one button, for a recording that is fetched when first played (all of it, or one stretch). */
export function PlayButton(props: {
  load: () => Promise<ArrayBuffer>;
  start?: number;
  end?: number;
  label: string;
  describe: string;
  className?: string;
}) {
  const [state, setState] = useState<State>("idle");
  const context = useRef<AudioContext | null>(null);

  const pause = useCallback(() => {
    void context.current?.suspend();
    setState((s) => (s === "playing" || s === "loading" ? "paused" : s));
  }, []);

  const close = useCallback(() => {
    void context.current?.close();
    context.current = null;
  }, []);

  useEffect(
    () => () => {
      if (hasSound(pause)) pauseAll();
      close();
    },
    [pause, close],
  );

  const toggle = async () => {
    if (state === "playing") return pause();
    takeOver(pause);
    if (state === "paused" && context.current) {
      await context.current.resume();
      return setState("playing");
    }
    close();
    setState("loading");
    try {
      const next = new AudioContext();
      context.current = next;
      const source = next.createBufferSource();
      source.buffer = await next.decodeAudioData(await props.load());
      // closed, or something else was started while this was loading
      if (context.current !== next) return;
      if (!hasSound(pause)) {
        close();
        return setState("idle");
      }
      source.connect(next.destination);
      source.onended = () => {
        if (context.current !== next) return;
        close();
        setState("idle");
      };
      const from = Math.max(0, props.start ?? 0);
      source.start(0, from, props.end === undefined ? undefined : props.end - from);
      setState("playing");
    } catch {
      close();
      setState("failed");
    }
  };

  const playing = state === "playing";
  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={state === "loading"}
      aria-label={`${playing ? "Pause" : "Play"}: ${props.describe}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs hover:bg-slate-50",
        props.className,
      )}
    >
      {playing ? <LuPause className="size-3" /> : <LuPlay className="size-3" />}{" "}
      {state === "failed" ? "No audio" : playing && props.label === "Play" ? "Pause" : props.label}
    </button>
  );
}
