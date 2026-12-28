import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CoursesModule } from "./modules/courses/courses.module";
import { RoleplayModule } from "./modules/roleplay/roleplay.module";
import { SpeechAssessmentModule } from "./modules/speech-assessment/speech-assessment.module";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [PrismaModule, AuthModule, AdminUsersModule, CoursesModule, RoleplayModule, SpeechAssessmentModule],
  controllers: [HealthController],
})
export class AppModule {}
