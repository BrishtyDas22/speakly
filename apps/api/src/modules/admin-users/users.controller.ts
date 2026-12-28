import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { RequireRole } from "../auth/require-role";
import { apiError } from "./team-input";
import { UserAdminService } from "./user-admin.service";
import { UsersService } from "./users.service";

const MAX_IDS = 200;

@RequireRole("admin")
@Controller("admin/users")
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly admin: UserAdminService,
  ) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Get(":id")
  detail(@Param("id") id: string) {
    return this.users.detail(id);
  }

  @Get(":id/reports/:reportId")
  report(@Param("id") id: string, @Param("reportId") reportId: string) {
    return this.users.report(id, reportId);
  }

  @Get(":id/roleplay/:sessionId")
  roleplayResult(@Param("id") id: string, @Param("sessionId") sessionId: string) {
    return this.users.roleplayResult(id, sessionId);
  }

  @Put("team")
  @HttpCode(204)
  setTeam(@Body() body: unknown) {
    const { userIds, teamId } = (body ?? {}) as Record<string, unknown>;
    const ids: string[] = Array.isArray(userIds) && userIds.every((id) => typeof id === "string") ? userIds : [];
    // A missing teamId is refused, so a broken request can't take people out of their team.
    if (!ids.length || ids.length > MAX_IDS || (teamId !== null && typeof teamId !== "string")) {
      throw apiError(400, "invalid_input", `Choose 1 to ${MAX_IDS} users and a team.`);
    }
    return this.users.setTeam(ids, teamId);
  }

  @Post()
  invite(@Body() body: unknown) {
    const { email, teamId } = (body ?? {}) as Record<string, unknown>;
    if (typeof email !== "string" || (teamId != null && typeof teamId !== "string")) {
      throw apiError(400, "invalid_input", "Enter an email address.");
    }
    return this.admin.invite({ email, teamId: teamId ?? null });
  }

  @Post(":id/resend-invite")
  @HttpCode(200)
  resendInvite(@Param("id") id: string) {
    return this.admin.resendInvite(id);
  }

  @Delete(":id/invite")
  @HttpCode(204)
  revokeInvite(@Param("id") id: string) {
    return this.admin.revokeInvite(id);
  }

  @Post(":id/deactivate")
  @HttpCode(204)
  deactivate(@Param("id") id: string) {
    return this.admin.deactivate(id);
  }

  @Post(":id/reactivate")
  @HttpCode(204)
  reactivate(@Param("id") id: string) {
    return this.admin.reactivate(id);
  }
}
