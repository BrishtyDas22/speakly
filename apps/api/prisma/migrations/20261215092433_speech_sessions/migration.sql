-- CreateEnum
CREATE TYPE "SpeechSessionStatus" AS ENUM ('queued', 'processing', 'done', 'failed');

-- CreateTable
CREATE TABLE "SpeechSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "speechTopicId" TEXT NOT NULL,
    "audioPath" TEXT NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "status" "SpeechSessionStatus" NOT NULL DEFAULT 'queued',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "reportId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpeechSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SpeechSession_reportId_key" ON "SpeechSession"("reportId");

-- CreateIndex
CREATE INDEX "SpeechSession_userId_createdAt_idx" ON "SpeechSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SpeechSession_status_idx" ON "SpeechSession"("status");

-- AddForeignKey
ALTER TABLE "SpeechSession" ADD CONSTRAINT "SpeechSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpeechSession" ADD CONSTRAINT "SpeechSession_speechTopicId_fkey" FOREIGN KEY ("speechTopicId") REFERENCES "SpeechTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpeechSession" ADD CONSTRAINT "SpeechSession_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;
