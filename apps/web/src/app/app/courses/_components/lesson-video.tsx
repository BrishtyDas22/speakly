"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuCirclePlay } from "react-icons/lu";
import { Chip } from "@/components/ui/primitives";
import { COURSES_API_REAL } from "@/lib/courses-api";
import type { LessonVideo as LessonVideoData } from "@/lib/types";
import { applyTick, emptyProgress, loadProgress, type VideoProgress } from "./video-progress";
import { loadVideoProgress, reportVideoProgress } from "./video-progress-api";
import { YouTubePlayer } from "./youtube-player";

/** The lesson's video with the learner's watch progress. Client-only. */
export function LessonVideo({ userId, lessonId, video }: { userId: string; lessonId: string; video: LessonVideoData }) {
  // In this browser the progress is known at once. From the API it is loaded first, and the player
  // waits for it so the video resumes where the learner stopped.
  const [progress, setProgress] = useState<VideoProgress>(() =>
    COURSES_API_REAL ? emptyProgress() : loadProgress(userId, lessonId, video.youtubeId),
  );
  const [ready, setReady] = useState(!COURSES_API_REAL);
  const latest = useRef(progress);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!COURSES_API_REAL) return;
    let alive = true;
    loadVideoProgress(userId, lessonId, video.youtubeId)
      .catch(() => emptyProgress()) // a failed load must not block the video
      .then((p) => {
        if (!alive) return;
        latest.current = p;
        setProgress(p);
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [userId, lessonId, video.youtubeId]);

  const onProgress = useCallback(
    (positionSec: number, durationSec: number, ended: boolean) => {
      const next = applyTick(latest.current, positionSec, durationSec, ended);
      latest.current = next;
      setProgress(next);
      // One report at a time, in order: the API reads and then writes, so two reports sent together
      // (for example pause and end) could overwrite each other and lose a "watched" count.
      // A failed save only loses that report; the next one carries on.
      queue.current = queue.current
        .then(() => reportVideoProgress(userId, lessonId, video.youtubeId, next, { positionSec, durationSec, ended }))
        .catch(() => undefined);
    },
    [userId, lessonId, video.youtubeId],
  );

  return (
    <div className="px-2 pt-4 pb-2">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <LuCirclePlay className="size-4 text-brand-600" />
        <span className="min-w-0 flex-1 text-sm font-semibold">Watch first: {video.title}</span>
        {progress.status === "completed" ? (
          <Chip tone="green">Watched{progress.watchCount > 1 ? ` ×${progress.watchCount}` : ""}</Chip>
        ) : progress.status === "in_progress" ? (
          <Chip tone="brand">{progress.percent}% watched</Chip>
        ) : (
          <Chip>Not watched</Chip>
        )}
      </div>
      {ready && (
        <YouTubePlayer
          videoId={video.youtubeId}
          title={video.title}
          startSec={progress.watchedSec}
          onProgress={onProgress}
        />
      )}
    </div>
  );
}
