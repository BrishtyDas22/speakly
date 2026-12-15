import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";
import { CoursesModule } from "./modules/courses/courses.module";
import { RoleplayModule } from "./modules/roleplay/roleplay.module";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [AdminUsersModule, CoursesModule, RoleplayModule],
  controllers: [HealthController],
})
export class AppModule {}
