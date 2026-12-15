// Watch progress for lesson videos, one entry per user, lesson and video
// (when an admin replaces a lesson's video, the learner starts the new one fresh).
// Stored in localStorage for now; the backend (courses module) will replace
// load/save later without changing the rules in applyTick.

export type VideoStatus = "not_started" | "in_progress" | "completed";

export interface VideoProgress {
  status: VideoStatus;
  /** Resume position in seconds */
  watchedSec: number;
  /** Furthest point reached, 0-100. Never goes down. */
  percent: number;
  /** Number of times the video was played to the end */
  watchCount: number;
  /** ISO date, "" if never watched */
  lastWatchedAt: string;
}

const KEY = "speakly.lessonVideos.v1";
/** A video counts as watched at this percent, so skipping the outro is fine. */
export const COMPLETE_AT = 90;

export const progressKey = (userId: string, lessonId: string, videoId: string) => `${userId}:${lessonId}:${videoId}`;

export function emptyProgress(): VideoProgress {
  return { status: "not_started", watchedSec: 0, percent: 0, watchCount: 0, lastWatchedAt: "" };
}

/** Pure update rule. `ended` = the video was played to the end. */
export function applyTick(
  prev: VideoProgress,
  positionSec: number,
  durationSec: number,
  ended: boolean,
  now: Date = new Date(),
): VideoProgress {
  const percent = durationSec > 0 ? Math.min(100, (positionSec / durationSec) * 100) : prev.percent;
  const reached = Math.max(prev.percent, ended ? 100 : percent);
  const completed = prev.status === "completed" || reached >= COMPLETE_AT || ended;
  // The player reports once more when the page is left. After a full watch that
  // position is the end of the video, which must not become the resume point.
  const atEnd = durationSec > 0 && positionSec >= durationSec - 1;
  return {
    status: completed ? "completed" : "in_progress",
    // after a full watch, start from the beginning next time
    watchedSec: ended || atEnd ? 0 : Math.floor(positionSec),
    percent: Math.round(reached),
    watchCount: prev.watchCount + (ended ? 1 : 0),
    lastWatchedAt: now.toISOString(),
  };
}

function readAll(): Record<string, VideoProgress> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, VideoProgress>;
  } catch {
    return {};
  }
}

export function loadProgress(userId: string, lessonId: string, videoId: string): VideoProgress {
  return readAll()[progressKey(userId, lessonId, videoId)] ?? emptyProgress();
}

export function saveProgress(userId: string, lessonId: string, videoId: string, p: VideoProgress) {
  const all = readAll();
  all[progressKey(userId, lessonId, videoId)] = p;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: progress just stays in memory for this visit */
  }
}
