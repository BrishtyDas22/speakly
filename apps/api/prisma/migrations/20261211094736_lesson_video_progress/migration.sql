-- CreateEnum
CREATE TYPE "VideoWatchStatus" AS ENUM ('in_progress', 'completed');

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "videoTitle" TEXT;

-- CreateTable
CREATE TABLE "LessonVideoProgress" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "youtubeId" TEXT NOT NULL,
    "status" "VideoWatchStatus" NOT NULL DEFAULT 'in_progress',
    "watchedSec" INTEGER NOT NULL DEFAULT 0,
    "percent" INTEGER NOT NULL DEFAULT 0,
    "watchCount" INTEGER NOT NULL DEFAULT 0,
    "lastWatchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonVideoProgress_pkey" PRIMARY KEY ("userId","lessonId","youtubeId")
);

-- CreateIndex
CREATE INDEX "LessonVideoProgress_lessonId_idx" ON "LessonVideoProgress"("lessonId");

-- AddForeignKey
ALTER TABLE "LessonVideoProgress" ADD CONSTRAINT "LessonVideoProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonVideoProgress" ADD CONSTRAINT "LessonVideoProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
