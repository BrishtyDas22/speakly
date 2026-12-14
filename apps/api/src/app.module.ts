import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [AdminUsersModule],
  controllers: [HealthController],
})
export class AppModule {}
