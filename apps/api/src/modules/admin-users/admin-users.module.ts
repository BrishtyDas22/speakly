import { Module } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { TeamsController } from "./teams.controller";
import { TeamsService } from "./teams.service";
import { UserAdminService } from "./user-admin.service";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  controllers: [UsersController, TeamsController],
  providers: [PrismaService, UsersService, TeamsService, UserAdminService],
})
export class AdminUsersModule {}
