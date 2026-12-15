"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuCirclePlay, LuSkipForward } from "react-icons/lu";
import { Button, Chip } from "@/components/ui/primitives";
import { COURSES_API_REAL } from "@/lib/courses-api";
import type { LessonVideo as LessonVideoData } from "@/lib/types";
import { applyTick, emptyProgress, loadProgress, type VideoProgress } from "./video-progress";
import { loadVideoProgress, reportVideoProgress } from "./video-progress-api";
import { YouTubePlayer } from "./youtube-player";

/** The lesson's video with the learner's watch progress. Client-only. */
export function LessonVideo({
  userId,
  lessonId,
  video,
  onSkipLesson,
}: {
  userId: string;
  lessonId: string;
  video: LessonVideoData;
  /** Given when there is a next lesson: shows "Skip to next lesson" */
  onSkipLesson?: () => void;
}) {
  // Skipping only hides the player for this visit. It does not count as watched.
  const [skipped, setSkipped] = useState(false);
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
      {skipped ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm text-ink-soft ring-1 ring-ink/10">
          <span className="flex-1">Video skipped. You can go straight to the topics below.</span>
          <Button type="button" size="sm" variant="secondary" onClick={() => setSkipped(false)}>
            Watch video
          </Button>
          {onSkipLesson && (
            <Button type="button" size="sm" variant="ghost" onClick={onSkipLesson}>
              Skip to next lesson <LuSkipForward className="size-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <>
          {ready && (
            <YouTubePlayer
              videoId={video.youtubeId}
              title={video.title}
              startSec={progress.watchedSec}
              onProgress={onProgress}
            />
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setSkipped(true)}>
              Skip video
            </Button>
            {onSkipLesson && (
              <Button type="button" size="sm" variant="ghost" onClick={onSkipLesson}>
                Skip to next lesson <LuSkipForward className="size-3.5" />
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
