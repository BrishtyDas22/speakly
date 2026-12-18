-- CreateTable
CREATE TABLE "LessonGapExercise" (
    "lessonId" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "LessonGapExercise_pkey" PRIMARY KEY ("lessonId")
);

-- AddForeignKey
ALTER TABLE "LessonGapExercise" ADD CONSTRAINT "LessonGapExercise_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
