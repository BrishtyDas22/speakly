-- CreateEnum
CREATE TYPE "RoleplayMode" AS ENUM ('surprise', 'custom');

-- CreateEnum
CREATE TYPE "RoleplaySessionStatus" AS ENUM ('active', 'completed', 'assessing', 'report_ready', 'report_partial', 'abandoned');

-- CreateEnum
CREATE TYPE "RoleplayStage" AS ENUM ('warm_up', 'explanation', 'ending');

-- CreateEnum
CREATE TYPE "RoleplayQuestionType" AS ENUM ('explain', 'short');

-- CreateEnum
CREATE TYPE "RoleplayTurnStatus" AS ENUM ('open', 'done');

-- CreateEnum
CREATE TYPE "RoleplayDecision" AS ENUM ('nudge', 'next', 'complete');

-- CreateEnum
CREATE TYPE "RoleplayAnswerQuality" AS ENUM ('ok', 'too_short', 'no_reason', 'off_topic', 'unintelligible');

-- CreateEnum
CREATE TYPE "RoleplayListener" AS ENUM ('client', 'manager', 'colleague', 'friend');

-- CreateEnum
CREATE TYPE "RoleplayJobStatus" AS ENUM ('pending', 'converting', 'transcribing', 'scoring', 'done', 'failed', 'not_assessed');

-- CreateTable
CREATE TABLE "RoleplaySession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "RoleplayMode" NOT NULL,
    "topicId" TEXT,
    "customTopic" TEXT,
    "topicTitle" TEXT NOT NULL,
    "scenario" JSONB NOT NULL,
    "level" "Cefr" NOT NULL DEFAULT 'B1',
    "totalTurns" INTEGER NOT NULL DEFAULT 5,
    "turnsCompleted" INTEGER NOT NULL DEFAULT 0,
    "status" "RoleplaySessionStatus" NOT NULL DEFAULT 'active',
    "report" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "RoleplaySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleplayTurn" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "stage" "RoleplayStage" NOT NULL,
    "questionType" "RoleplayQuestionType" NOT NULL,
    "question" TEXT NOT NULL,
    "hint" TEXT,
    "listener" "RoleplayListener",
    "minSeconds" INTEGER,
    "nudgesUsed" INTEGER NOT NULL DEFAULT 0,
    "currentPrompt" TEXT NOT NULL,
    "currentHint" TEXT,
    "status" "RoleplayTurnStatus" NOT NULL DEFAULT 'open',
    "finalAttemptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoleplayTurn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleplayAttempt" (
    "id" TEXT NOT NULL,
    "turnId" TEXT NOT NULL,
    "attemptNo" INTEGER NOT NULL,
    "aiQuestion" TEXT NOT NULL,
    "hint" TEXT,
    "listener" "RoleplayListener",
    "transcript" TEXT,
    "audioKey" TEXT,
    "wavKey" TEXT,
    "durationS" DOUBLE PRECISION,
    "clientDurationMs" INTEGER,
    "answerQuality" "RoleplayAnswerQuality",
    "hasReason" BOOLEAN,
    "decision" "RoleplayDecision",
    "fallback" BOOLEAN NOT NULL DEFAULT false,
    "responseSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoleplayAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleplayAssessmentJob" (
    "id" TEXT NOT NULL,
    "turnId" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "status" "RoleplayJobStatus" NOT NULL DEFAULT 'pending',
    "retries" INTEGER NOT NULL DEFAULT 0,
    "transcribeResult" JSONB,
    "turnResult" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "RoleplayAssessmentJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleplayTopicSeed" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "aiRole" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "listener" "RoleplayListener" NOT NULL,
    "situation" TEXT NOT NULL,
    "difficulty" "Cefr" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RoleplayTopicSeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleplayTopicHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "cycle" INTEGER NOT NULL DEFAULT 1,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoleplayTopicHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoleplaySession_userId_createdAt_idx" ON "RoleplaySession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "RoleplaySession_userId_status_idx" ON "RoleplaySession"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "RoleplayTurn_sessionId_position_key" ON "RoleplayTurn"("sessionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "RoleplayAttempt_turnId_attemptNo_key" ON "RoleplayAttempt"("turnId", "attemptNo");

-- CreateIndex
CREATE UNIQUE INDEX "RoleplayAssessmentJob_turnId_key" ON "RoleplayAssessmentJob"("turnId");

-- CreateIndex
CREATE INDEX "RoleplayAssessmentJob_status_createdAt_idx" ON "RoleplayAssessmentJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RoleplayTopicHistory_userId_cycle_idx" ON "RoleplayTopicHistory"("userId", "cycle");

-- CreateIndex
CREATE INDEX "RoleplayTopicHistory_topicId_idx" ON "RoleplayTopicHistory"("topicId");

-- AddForeignKey
ALTER TABLE "RoleplaySession" ADD CONSTRAINT "RoleplaySession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplaySession" ADD CONSTRAINT "RoleplaySession_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "RoleplayTopicSeed"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayTurn" ADD CONSTRAINT "RoleplayTurn_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "RoleplaySession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayAttempt" ADD CONSTRAINT "RoleplayAttempt_turnId_fkey" FOREIGN KEY ("turnId") REFERENCES "RoleplayTurn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayAssessmentJob" ADD CONSTRAINT "RoleplayAssessmentJob_turnId_fkey" FOREIGN KEY ("turnId") REFERENCES "RoleplayTurn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayAssessmentJob" ADD CONSTRAINT "RoleplayAssessmentJob_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "RoleplayAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayTopicHistory" ADD CONSTRAINT "RoleplayTopicHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleplayTopicHistory" ADD CONSTRAINT "RoleplayTopicHistory_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "RoleplayTopicSeed"("id") ON DELETE CASCADE ON UPDATE CASCADE;
