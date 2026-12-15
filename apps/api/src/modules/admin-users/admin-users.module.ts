import { Module } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { TeamsController } from "./teams.controller";
import { TeamsService } from "./teams.service";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  controllers: [UsersController, TeamsController],
  providers: [PrismaService, UsersService, TeamsService],
})
export class AdminUsersModule {}
