-- The learner's job role, and the role target saved with a Speech Analyzer report.
ALTER TABLE "User" ADD COLUMN "jobRole" TEXT;
ALTER TABLE "Report" ADD COLUMN "roleTarget" JSONB;
