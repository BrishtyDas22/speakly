-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "category" TEXT,
ADD COLUMN     "coaching" JSONB,
ADD COLUMN     "fluency" JSONB,
ADD COLUMN     "pronunciation" JSONB,
ADD COLUMN     "timedWords" JSONB;
