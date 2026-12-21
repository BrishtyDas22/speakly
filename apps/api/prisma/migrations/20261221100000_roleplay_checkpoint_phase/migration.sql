-- Role Play: after the 5 required questions the learner chooses to continue (bonus questions) or end.
ALTER TYPE "RoleplayStage" ADD VALUE 'extra';

CREATE TYPE "RoleplayPhase" AS ENUM ('core', 'checkpoint', 'extended');

ALTER TABLE "RoleplaySession"
  ADD COLUMN "phase" "RoleplayPhase" NOT NULL DEFAULT 'core',
  ADD COLUMN "coreCompletedAt" TIMESTAMP(3),
  ADD COLUMN "checkpointTries" INTEGER NOT NULL DEFAULT 0;
