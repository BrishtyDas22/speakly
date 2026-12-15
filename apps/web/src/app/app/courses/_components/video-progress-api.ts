// Where watch progress is kept: the API (NEXT_PUBLIC_COURSES_API=real) or this browser (the default).
import { COURSES_API_REAL, request } from "@/lib/courses-api";
import { loadProgress, saveProgress, type VideoProgress } from "./video-progress";

const path = (userId: string, lessonId: string) => `/users/${userId}/lessons/${lessonId}/video-progress`;

export async function loadVideoProgress(userId: string, lessonId: string, videoId: string): Promise<VideoProgress> {
  if (!COURSES_API_REAL) return loadProgress(userId, lessonId, videoId);
  const p = await request<VideoProgress>("GET", path(userId, lessonId));
  return {
    status: p.status,
    watchedSec: p.watchedSec,
    percent: p.percent,
    watchCount: p.watchCount,
    lastWatchedAt: p.lastWatchedAt,
  };
}

/** Saves what the player just reported. `next` is the same result the API works out itself. */
export async function reportVideoProgress(
  userId: string,
  lessonId: string,
  videoId: string,
  next: VideoProgress,
  tick: { positionSec: number; durationSec: number; ended: boolean },
): Promise<void> {
  if (!COURSES_API_REAL) {
    saveProgress(userId, lessonId, videoId, next);
    return;
  }
  // keepalive: the last report (pause, end, leaving the page) still arrives if the tab is closed
  await request("POST", path(userId, lessonId), { youtubeId: videoId, ...tick }, true);
}
