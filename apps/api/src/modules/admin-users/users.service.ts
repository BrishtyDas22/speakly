import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service";
import { apiError } from "./team-input";
import { toUserRow, type TeamRef, type UserRow } from "./user-row";

const teamNotFound = () => apiError(404, "team_not_found", "This team no longer exists.");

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

  async setTeam(userIds: string[], teamId: string | null): Promise<void> {
    if (teamId !== null && !(await this.prisma.team.findUnique({ where: { id: teamId }, select: { id: true } }))) {
      throw teamNotFound();
    }
    try {
      const { count } = await this.prisma.user.updateMany({
        where: { id: { in: userIds }, role: "user" }, // never the admin
        data: { teamId },
      });
      if (!count) throw apiError(404, "user_not_found", "This user no longer exists.");
    } catch (e) {
      if ((e as { code?: string }).code === "P2003") throw teamNotFound(); // deleted a moment ago
      throw e;
    }
  }
}
