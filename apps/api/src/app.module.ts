import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { CoursesModule } from "./modules/courses/courses.module";

// Each part adds its module to `imports` in its own PR (one line per module).
@Module({
  imports: [CoursesModule],
  controllers: [HealthController],
})
export class AppModule {}
