import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";
import { RoleplayModule } from "./modules/roleplay/roleplay.module";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [AdminUsersModule, RoleplayModule],
  controllers: [HealthController],
})
export class AppModule {}
