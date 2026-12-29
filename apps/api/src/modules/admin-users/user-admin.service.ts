// Changes the admin makes to learners. Every status rule sits in the `where` of the write, so it holds when two requests race.
import { randomBytes } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { ApiError } from "../auth/auth.errors";
import { hashToken } from "../auth/auth.service";
import { inviteEmail, SEND_EMAIL, type SendEmail } from "../auth/email";
import { emailError } from "../auth/validate";

const code = (e: unknown) => (e as { code?: string }).code;

function newInvite() {
  const token = randomBytes(32).toString("base64url");
  return { token, data: { invitedAt: new Date(), inviteTokenHash: hashToken(token) } };
}

@Injectable()
export class UserAdminService {
  private readonly log = new Logger("UserAdmin");

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SEND_EMAIL) private readonly sendEmail: SendEmail,
  ) {}

  /** False when the email provider refused it. The user stays invited either way. */
  private async sendInvite(email: string, token: string): Promise<boolean> {
    const link = new URL(`/signup?invite=${token}`, process.env.WEB_ORIGIN ?? "http://localhost:3000").href;
    try {
      await this.sendEmail(inviteEmail(email, link));
      return true;
    } catch (e) {
      this.log.error(`Invitation email failed: ${String(e)}`);
      return false;
    }
  }

  /** Why a write matched nothing: no such learner, or the wrong status. */
  private async refusal(id: string): Promise<never> {
    const row = await this.prisma.user.findFirst({ where: { id, role: "user" }, select: { id: true } });
    throw new ApiError(row ? "wrong_status" : "user_not_found");
  }

  /** `userId` on a duplicate lets the form link to that learner; the admin gets no link. */
  private async duplicate(email: string): Promise<ApiError | null> {
    const row = await this.prisma.user.findUnique({ where: { email } }); // emails are stored lower-case
    if (!row) return null;
    return new ApiError("user_exists", row.role === "admin" ? {} : { userId: row.id });
  }

  async invite(input: { email: string; teamId: string | null }): Promise<{ email: string; emailSent: boolean }> {
    const email = input.email.trim().toLowerCase();
    const invalid = emailError(email);
    if (invalid) throw new ApiError("invalid_input", { message: invalid, field: "email" });
    if (email === process.env.MANAGER_EMAIL?.trim().toLowerCase()) throw new ApiError("user_exists");
    const taken = await this.duplicate(email);
    if (taken) throw taken;
    if (input.teamId && !(await this.prisma.team.findUnique({ where: { id: input.teamId }, select: { id: true } }))) {
      throw new ApiError("team_not_found");
    }

    const { token, data } = newInvite();
    try {
      await this.prisma.user.create({
        data: { email, status: "invited", source: "invite", teamId: input.teamId, ...data },
      });
    } catch (e) {
      const raced = code(e) === "P2002" && (await this.duplicate(email));
      if (raced) throw raced;
      if (code(e) === "P2003") throw new ApiError("team_not_found"); // deleted a moment ago
      throw e;
    }
    return { email, emailSent: await this.sendInvite(email, token) };
  }

  async resendInvite(id: string): Promise<{ email: string; emailSent: boolean }> {
    const { token, data } = newInvite(); // replaces the old hash, so the old link dies
    const { count } = await this.prisma.user.updateMany({ where: { id, role: "user", status: "invited" }, data });
    if (!count) return this.refusal(id);
    const { email } = await this.prisma.user.findUniqueOrThrow({ where: { id } });
    return { email, emailSent: await this.sendInvite(email, token) };
  }

  /** Deletes the record. Course assignments go with it (database cascade). */
  async revokeInvite(id: string): Promise<void> {
    const { count } = await this.prisma.user.deleteMany({ where: { id, role: "user", status: "invited" } });
    if (!count) await this.refusal(id);
  }

  /** Also ends every session at once. */
  async deactivate(id: string): Promise<void> {
    const [{ count }] = await this.prisma.$transaction([
      this.prisma.user.updateMany({ where: { id, role: "user", status: "active" }, data: { status: "deactivated" } }),
      this.prisma.authSession.deleteMany({ where: { userId: id, user: { role: "user", status: "deactivated" } } }),
    ]);
    if (!count) await this.refusal(id);
  }

  async reactivate(id: string): Promise<void> {
    const { count } = await this.prisma.user.updateMany({
      where: { id, role: "user", status: "deactivated" },
      data: { status: "active" },
    });
    if (!count) await this.refusal(id);
  }
}
