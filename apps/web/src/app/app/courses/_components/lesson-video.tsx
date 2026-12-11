"use client";

import { useCallback, useRef, useState } from "react";
import { LuCirclePlay } from "react-icons/lu";
import { Chip } from "@/components/ui/primitives";
import type { LessonVideo as LessonVideoData } from "@/lib/types";
import { applyTick, loadProgress, saveProgress, type VideoProgress } from "./video-progress";
import { YouTubePlayer } from "./youtube-player";

/** The lesson's video with the learner's watch progress. Client-only (reads localStorage). */
export function LessonVideo({ userId, lessonId, video }: { userId: string; lessonId: string; video: LessonVideoData }) {
  const [progress, setProgress] = useState<VideoProgress>(() => loadProgress(userId, lessonId, video.youtubeId));
  const latest = useRef(progress);

  const onProgress = useCallback(
    (positionSec: number, durationSec: number, ended: boolean) => {
      const next = applyTick(latest.current, positionSec, durationSec, ended);
      latest.current = next;
      saveProgress(userId, lessonId, video.youtubeId, next);
      setProgress(next);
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
      <YouTubePlayer
        videoId={video.youtubeId}
        title={video.title}
        startSec={progress.watchedSec}
        onProgress={onProgress}
      />
    </div>
  );
}
