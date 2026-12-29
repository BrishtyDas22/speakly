import { Global, Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SEND_EMAIL, sendEmail } from "./email";
import { OriginGuard } from "./origin.guard";
import { RoleGuard } from "./require-role";

/** Global, so any module can use `@RequireRole` and `@CurrentUser` without importing it. */
@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, OriginGuard, RoleGuard, { provide: SEND_EMAIL, useValue: sendEmail }],
  exports: [AuthService, SEND_EMAIL],
})
export class AuthModule {}
