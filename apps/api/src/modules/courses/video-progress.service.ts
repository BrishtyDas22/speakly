import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { LessonVideoProgress } from "../../generated/prisma/client";
import { youtubeIdFrom } from "./course-shapes";
import { PrismaService } from "../../prisma/prisma.service";
import { applyTick, emptyProgress, type VideoProgressDto, type VideoTick } from "./video-progress";

export type LessonVideoProgressDto = VideoProgressDto & { youtubeId: string };

function toDto(row: LessonVideoProgress | null): VideoProgressDto {
  if (!row) return emptyProgress();
  return {
    status: row.status,
    watchedSec: row.watchedSec,
    percent: row.percent,
    watchCount: row.watchCount,
    lastWatchedAt: row.lastWatchedAt.toISOString(),
  };
}

@Injectable()
export class VideoProgressService {
  constructor(private readonly db: PrismaService) {}

  /** The learner's progress on the lesson's current video. */
  async get(userId: string, lessonId: string): Promise<LessonVideoProgressDto> {
    const youtubeId = await this.currentVideo(userId, lessonId);
    const row = await this.db.lessonVideoProgress.findUnique({
      where: { userId_lessonId_youtubeId: { userId, lessonId, youtubeId } },
    });
    return { youtubeId, ...toDto(row) };
  }

  /** Saves one report from the player and returns the new progress. */
  async record(userId: string, lessonId: string, tick: VideoTick): Promise<LessonVideoProgressDto> {
    const youtubeId = await this.currentVideo(userId, lessonId);
    if (tick.youtubeId !== youtubeId) {
      throw new ConflictException("This lesson's video has changed. Reload the lesson.");
    }
    const key = { userId, lessonId, youtubeId };
    const next = await this.db.$transaction(async (tx) => {
      const row = await tx.lessonVideoProgress.findUnique({ where: { userId_lessonId_youtubeId: key } });
      const p = applyTick(toDto(row), tick.positionSec, tick.durationSec, tick.ended);
      const data = {
        status: p.status === "completed" ? ("completed" as const) : ("in_progress" as const),
        watchedSec: p.watchedSec,
        percent: p.percent,
        watchCount: p.watchCount,
        lastWatchedAt: new Date(p.lastWatchedAt),
      };
      return tx.lessonVideoProgress.upsert({
        where: { userId_lessonId_youtubeId: key },
        create: { ...key, ...data },
        update: data,
      });
    });
    return { youtubeId, ...toDto(next) };
  }

  /** The YouTube id of the lesson's video, if the lesson is in a course given to this learner. */
  private async currentVideo(userId: string, lessonId: string): Promise<string> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { teamId: true } });
    if (!user) throw new NotFoundException("User not found.");
    const lesson = await this.db.lesson.findFirst({
      where: {
        id: lessonId,
        course: {
          OR: [
            { userAssignments: { some: { userId } } },
            ...(user.teamId ? [{ teamAssignments: { some: { teamId: user.teamId } } }] : []),
          ],
        },
      },
      select: { videoUrl: true },
    });
    if (!lesson) throw new NotFoundException("This lesson isn't in a course assigned to you.");
    const youtubeId = lesson.videoUrl ? youtubeIdFrom(lesson.videoUrl) : null;
    if (!youtubeId) throw new NotFoundException("This lesson has no video.");
    return youtubeId;
  }
}
