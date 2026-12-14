import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { parseTeamInput } from "./team-input";
import { TeamsService } from "./teams.service";

// TODO(auth): guard with the admin role once the auth module exists.
@Controller("admin/teams")
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  list() {
    return this.teams.list();
  }

  @Post()
  create(@Body() body: unknown) {
    return this.teams.create(parseTeamInput(body));
  }

  @Put(":id")
  update(@Param("id") id: string, @Body() body: unknown) {
    return this.teams.update(id, parseTeamInput(body));
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("id") id: string) {
    return this.teams.remove(id);
  }
}
