import { BadRequestException } from "@nestjs/common";

// Watch progress for lesson videos. The rules are the same as
// apps/web/src/app/app/courses/_components/video-progress.ts, so the web app can
// switch from localStorage to this API without changing behaviour.

export type VideoStatus = "not_started" | "in_progress" | "completed";

export interface VideoProgressDto {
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

/** What the player sends: where it is now, and whether the video just ended. */
export interface VideoTick {
  youtubeId: string;
  positionSec: number;
  durationSec: number;
  ended: boolean;
}

/** A video counts as watched at this percent, so skipping the outro is fine. */
export const COMPLETE_AT = 90;

/** Longest video we accept: 24 hours. */
const MAX_SEC = 24 * 60 * 60;

export function emptyProgress(): VideoProgressDto {
  return { status: "not_started", watchedSec: 0, percent: 0, watchCount: 0, lastWatchedAt: "" };
}

/** Pure update rule. `ended` = the video was played to the end. */
export function applyTick(
  prev: VideoProgressDto,
  positionSec: number,
  durationSec: number,
  ended: boolean,
  now: Date = new Date(),
): VideoProgressDto {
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

function seconds(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX_SEC) {
    throw new BadRequestException(`${field} must be a number of seconds.`);
  }
  return v;
}

export function parseTick(body: unknown): VideoTick {
  if (typeof body !== "object" || body === null) throw new BadRequestException("Send the progress as JSON.");
  const b = body as Record<string, unknown>;
  if (typeof b.youtubeId !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(b.youtubeId)) {
    throw new BadRequestException("youtubeId must be an 11-character YouTube id.");
  }
  if (b.ended !== undefined && typeof b.ended !== "boolean") {
    throw new BadRequestException("ended must be true or false.");
  }
  const durationSec = seconds(b.durationSec, "durationSec");
  const positionSec = seconds(b.positionSec, "positionSec");
  return {
    youtubeId: b.youtubeId,
    durationSec,
    // a player can report a position a little past the end
    positionSec: durationSec > 0 ? Math.min(positionSec, durationSec) : positionSec,
    ended: b.ended === true,
  };
}
