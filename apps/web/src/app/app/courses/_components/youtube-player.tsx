"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/* Minimal typings for the YouTube IFrame API */
interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  playVideo(): void;
  pauseVideo(): void;
  setPlaybackRate(rate: number): void;
  seekTo(sec: number, allowSeekAhead: boolean): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: () => void };
    },
  ) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT as YTNamespace);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => {
        s.remove();
        apiPromise = null; // let the next try load the script again
        reject(new Error("YouTube player script failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

const RATE_KEY = "speakly.video.rate";
const CC_KEY = "speakly.video.captions";
const RATES = [1, 1.25, 1.5, 2];
function readSaved<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

function saveSetting(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the choice just won't be remembered */
  }
}

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

interface Props {
  videoId: string;
  title: string;
  startSec: number;
  /** Called every ~10 s while playing, and on pause, end and tab hide. */
  onProgress: (positionSec: number, durationSec: number, ended: boolean) => void;
}

/**
 * YouTube video with our own controls (play, seek, speed, captions, full screen).
 * Keyboard shortcuts work while the player has focus, so several players on one
 * page don't react to the same key.
 * Must only be rendered on the client (it reads localStorage on first render).
 */
export function YouTubePlayer({ videoId, title, startSec, onProgress }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const cb = useRef(onProgress);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(startSec);
  const [dur, setDur] = useState(0);
  const [rate, setRate] = useState(() => readSaved<number>(RATE_KEY, 1));
  const [captions, setCaptions] = useState(() => readSaved<boolean>(CC_KEY, false));
  const posRef = useRef(startSec);
  const rateRef = useRef(rate);
  const playingRef = useRef(false);
  const lastVideo = useRef<string | null>(null);

  useEffect(() => {
    cb.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let saveTimer: ReturnType<typeof setInterval> | undefined;
    let uiTimer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    let lastEnd = 0;
    let played = false;
    // A captions toggle remounts the player: continue from the current point.
    const sameVideo = lastVideo.current === videoId;
    const begin = sameVideo ? posRef.current : startSec;
    const resume = sameVideo && playingRef.current;
    lastVideo.current = videoId;
    posRef.current = begin;

    // Nothing is saved until the learner has actually pressed play.
    const report = (ended: boolean) => {
      if (!player || (!played && !ended)) return;
      cb.current(player.getCurrentTime(), player.getDuration(), ended);
    };
    const stopTimers = () => {
      clearInterval(saveTimer);
      clearInterval(uiTimer);
    };

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        const mount = document.createElement("div");
        hostRef.current.replaceChildren(mount);
        player = new YT.Player(mount, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: {
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            iv_load_policy: 3,
            playsinline: 1,
            autoplay: resume ? 1 : 0,
            start: Math.floor(begin),
            cc_load_policy: captions ? 1 : 0,
            cc_lang_pref: "en",
            hl: "en",
          },
          events: {
            onReady: () => {
              playerRef.current = player;
              player?.setPlaybackRate(rateRef.current);
              setDur(player?.getDuration() ?? 0);
              setReady(true);
            },
            onStateChange: (e) => {
              if (e.data === PLAYING) {
                played = true;
                playingRef.current = true;
                setPlaying(true);
                stopTimers();
                saveTimer = setInterval(() => report(false), 10_000);
                uiTimer = setInterval(() => {
                  if (!player) return;
                  posRef.current = player.getCurrentTime();
                  setPos(posRef.current);
                  setDur(player.getDuration());
                }, 500);
              } else if (e.data === PAUSED || e.data === ENDED) {
                playingRef.current = false;
                setPlaying(false);
                stopTimers();
                if (e.data === PAUSED) report(false);
                // YouTube can fire ENDED twice: count one full watch only
                else if (Date.now() - lastEnd > 5000) {
                  lastEnd = Date.now();
                  report(true);
                }
              }
            },
            onError: () => setFailed(true),
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    const onHide = () => {
      if (document.visibilityState === "hidden") report(false);
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      cancelled = true;
      stopTimers();
      document.removeEventListener("visibilitychange", onHide);
      try {
        report(false);
        player?.destroy();
      } catch {
        /* player already gone */
      }
      playerRef.current = null;
    };
    // startSec is only read when the video changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, captions]);

  const toggle = () => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (playing) p.pauseVideo();
    else p.playVideo();
  };

  const seek = (sec: number) => {
    playerRef.current?.seekTo(sec, true);
    posRef.current = sec;
    setPos(sec);
  };

  const changeRate = (r: number) => {
    playerRef.current?.setPlaybackRate(r);
    rateRef.current = r;
    setRate(r);
    saveSetting(RATE_KEY, r);
  };

  const toggleCaptions = () => {
    saveSetting(CC_KEY, !captions);
    // the player is rebuilt with the new caption setting
    setFailed(false);
    setReady(false);
    setPlaying(false);
    setCaptions(!captions);
  };

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void boxRef.current?.requestFullscreen();
  };

  // Space/K play-pause, arrows 5 s, J/L 10 s, F full screen, C captions, < > speed
  const onKeyDown = (e: React.KeyboardEvent) => {
    const p = playerRef.current;
    if (!p || !ready || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).tagName === "INPUT" && e.key.startsWith("Arrow")) return; // the seek bar
    // from posRef, not p.getCurrentTime(): YouTube reports the old time right after a seek,
    // so quick repeated presses would not add up
    const jump = (d: number) => seek(Math.max(0, Math.min(dur || Infinity, posRef.current + d)));
    const i = RATES.indexOf(rateRef.current);
    const actions: Record<string, () => void> = {
      " ": toggle,
      k: toggle,
      arrowleft: () => jump(-5),
      arrowright: () => jump(5),
      j: () => jump(-10),
      l: () => jump(10),
      f: fullscreen,
      c: toggleCaptions,
      "<": () => changeRate(RATES[Math.max(0, i - 1)]),
      ",": () => changeRate(RATES[Math.max(0, i - 1)]),
      ">": () => changeRate(RATES[Math.min(RATES.length - 1, i + 1)]),
      ".": () => changeRate(RATES[Math.min(RATES.length - 1, i + 1)]),
    };
    const action = actions[e.key.toLowerCase()];
    if (!action) return;
    if (e.key === " " && (e.target as HTMLElement).tagName === "BUTTON") return; // a focused button handles Space
    e.preventDefault();
    action();
  };

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={`Video: ${title}`}
      className="overflow-hidden rounded-xl bg-black outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <div className="relative aspect-video w-full">
        <div ref={hostRef} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
        {failed && (
          <div className="absolute inset-0 grid place-items-center bg-black/85 p-6 text-center text-sm text-white">
            This video can’t be played right now. Try again later.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-brand-900 px-3 py-2 text-white">
        <button
          type="button"
          onClick={toggle}
          disabled={!ready}
          className="w-14 rounded bg-white/10 py-1 text-sm hover:bg-white/20 disabled:opacity-40"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <span className="w-24 shrink-0 text-xs text-white/70 tabular-nums">
          {fmt(pos)} / {fmt(dur)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(dur))}
          value={Math.min(Math.floor(pos), Math.max(1, Math.floor(dur)))}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!ready}
          aria-label="Seek"
          className="order-last h-1 w-full basis-full accent-brand-400 sm:order-none sm:w-auto sm:flex-1 sm:basis-0"
        />
        <div className="flex overflow-hidden rounded bg-white/10 text-xs" role="group" aria-label="Playback speed">
          {RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => changeRate(r)}
              disabled={!ready}
              aria-pressed={rate === r}
              className={cn("px-2 py-1", rate === r ? "bg-brand-500" : "hover:bg-white/20")}
            >
              {r}x
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={toggleCaptions}
          aria-pressed={captions}
          title="Captions (C)"
          className={cn("rounded px-2 py-1 text-sm", captions ? "bg-brand-500" : "bg-white/10 hover:bg-white/20")}
        >
          CC
        </button>
        <button
          type="button"
          onClick={fullscreen}
          title="Full screen (F)"
          className="rounded bg-white/10 px-2 py-1 text-sm hover:bg-white/20"
        >
          Full screen
        </button>
      </div>
    </div>
  );
}
