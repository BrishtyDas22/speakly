import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [],
  controllers: [HealthController],
})
export class AppModule {}
