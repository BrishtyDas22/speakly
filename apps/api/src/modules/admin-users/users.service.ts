import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { toReport } from "./report";
import { apiError } from "./team-input";
import { toUserRow, type TeamRef, type UserRow } from "./user-row";

const REF = { id: true, name: true } as const;
const QUESTIONS = { orderBy: { position: "asc" } } as const;
const userNotFound = () => apiError(404, "user_not_found", "This user no longer exists.");
const teamNotFound = () => apiError(404, "team_not_found", "This team no longer exists.");

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<{ users: UserRow[]; teams: TeamRef[] }> {
    const [learners, teams] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: "user" }, // never the admin
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          avatarColor: true,
          status: true,
          invitedAt: true,
          team: { select: REF },
          // shortcut: loads every report, move the sums into SQL once there are tens of thousands.
          reports: { select: { createdAt: true, xp: true, ielts: true, level: true }, orderBy: { createdAt: "asc" } },
        },
      }),
      this.prisma.team.findMany({ select: REF, orderBy: { name: "asc" } }),
    ]);
    return { users: learners.map((l) => toUserRow(l)), teams };
  }

  async detail(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, role: "user" },
      // Named columns only, so inviteTokenHash is never read.
      select: {
        id: true,
        name: true,
        email: true,
        avatarColor: true,
        status: true,
        invitedAt: true,
        createdAt: true,
        teamId: true,
        team: { select: REF },
        reports: { include: { questions: QUESTIONS }, orderBy: { createdAt: "asc" } },
      },
    });
    if (!user) throw userNotFound();
    const [teams, courses] = await Promise.all([
      this.prisma.team.findMany({ select: REF, orderBy: { name: "asc" } }),
      this.prisma.course.findMany({
        where: {
          OR: [
            { userAssignments: { some: { userId: id } } },
            ...(user.teamId ? [{ teamAssignments: { some: { teamId: user.teamId } } }] : []),
          ],
        },
        select: { ...REF, lessons: { select: { topics: { select: { id: true } } } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const practised = new Set(user.reports.map((r) => r.lessonTopicId));
    return {
      user: { ...toUserRow(user), joinedAt: user.createdAt.toISOString() },
      teams,
      reports: user.reports.map(toReport), // oldest first
      courses: courses.map((c) => {
        const topics = c.lessons.flatMap((l) => l.topics);
        return { id: c.id, name: c.name, total: topics.length, done: topics.filter((t) => practised.has(t.id)).length };
      }),
    };
  }

  /** The report must belong to that learner. */
  async report(userId: string, reportId: string) {
    const row = await this.prisma.report.findFirst({
      where: { id: reportId, userId, user: { role: "user" } },
      include: { questions: QUESTIONS },
    });
    if (!row) throw apiError(404, "report_not_found", "This report doesn't exist.");
    return toReport(row);
  }

  async setTeam(userIds: string[], teamId: string | null): Promise<void> {
    if (teamId !== null && !(await this.prisma.team.findUnique({ where: { id: teamId }, select: { id: true } }))) {
      throw teamNotFound();
    }
    const ids = [...new Set(userIds)];
    // All or nothing: one unknown id or the admin refuses the whole call, before anyone moves.
    if ((await this.prisma.user.count({ where: { id: { in: ids }, role: "user" } })) !== ids.length) {
      throw userNotFound();
    }
    try {
      await this.prisma.user.updateMany({ where: { id: { in: ids }, role: "user" }, data: { teamId } });
    } catch (e) {
      if ((e as { code?: string }).code === "P2003") throw teamNotFound(); // deleted a moment ago
      throw e;
    }
  }
}
