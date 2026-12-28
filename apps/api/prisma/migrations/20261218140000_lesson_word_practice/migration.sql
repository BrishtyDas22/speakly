-- CreateTable
CREATE TABLE "LessonWordPractice" (
    "lessonId" TEXT NOT NULL,
    "words" TEXT[],

    CONSTRAINT "LessonWordPractice_pkey" PRIMARY KEY ("lessonId")
);

-- AddForeignKey
ALTER TABLE "LessonWordPractice" ADD CONSTRAINT "LessonWordPractice_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
