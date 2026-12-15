import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { apiError, type TeamInput } from "./team-input";
import type { TeamRef } from "./user-row";
import { UsersService } from "./users.service";

const REF = { id: true, name: true } as const;
const taken = () => apiError(409, "team_name_taken", "A team with this name already exists.", "name");
const notFound = () => apiError(404, "team_not_found", "This team no longer exists.");

/** Prisma error codes: P2002 = duplicate value, P2025 = no such row. */
function fromDb(e: unknown): unknown {
  const code = (e as { code?: string }).code;
  if (code === "P2002") return taken();
  return code === "P2025" ? notFound() : e;
}

@Injectable()
export class TeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  async list() {
    const [teams, { users }] = await Promise.all([
      this.prisma.team.findMany({ select: { ...REF, description: true } }),
      this.users.list(),
    ]);
    return { teams, users };
  }

  async create(data: TeamInput): Promise<TeamRef> {
    await this.assertNameFree(data.name);
    try {
      return await this.prisma.team.create({ data, select: REF });
    } catch (e) {
      throw fromDb(e);
    }
  }

  async update(id: string, data: TeamInput): Promise<TeamRef> {
    await this.assertNameFree(data.name, id);
    try {
      return await this.prisma.team.update({ where: { id }, data, select: REF });
    } catch (e) {
      throw fromDb(e);
    }
  }

  /** The database sets members to no team and removes the team's course assignments. */
  async remove(id: string): Promise<void> {
    const { count } = await this.prisma.team.deleteMany({ where: { id } });
    if (!count) throw notFound();
  }

  // The database index only blocks exact duplicates, so capitals are compared here.
  // shortcut: two saves at the same moment can still differ only in capitals; needs a lower(name) index (schema change).
  private async assertNameFree(name: string, ownId?: string): Promise<void> {
    const teams = await this.prisma.team.findMany({ select: REF });
    const lower = name.toLowerCase();
    if (teams.some((t) => t.id !== ownId && t.name.toLowerCase() === lower)) throw taken();
  }
}
