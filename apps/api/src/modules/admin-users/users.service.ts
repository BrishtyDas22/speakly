import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service";
import { toUserRow, type TeamRef, type UserRow } from "./user-row";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<{ users: UserRow[]; teams: TeamRef[] }> {
    const ref = { id: true, name: true } as const;
    const [learners, teams] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: "user" }, // never the admin
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          avatarColor: true,
          team: { select: ref },
          // shortcut: loads every report, move the sums into SQL once there are tens of thousands.
          reports: { select: { createdAt: true, xp: true, ielts: true, level: true }, orderBy: { createdAt: "asc" } },
        },
      }),
      this.prisma.team.findMany({ select: ref, orderBy: { name: "asc" } }),
    ]);
    return { users: learners.map(toUserRow), teams };
  }
}
