import { Body, Controller, Get, HttpCode, Param, Put } from "@nestjs/common";
import { RequireRole } from "../auth/require-role";
import { apiError } from "./team-input";
import { UsersService } from "./users.service";

const MAX_IDS = 200;

@RequireRole("admin")
@Controller("admin/users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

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
}
