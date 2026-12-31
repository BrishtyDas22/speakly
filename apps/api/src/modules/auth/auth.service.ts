// Signup, learner and admin login, logout, session check and password reset.
import { createHash, randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { APIError } from "better-auth/api";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { ApiError } from "./auth.errors";
import { createAuth, hashIdentifier, type Auth } from "./better-auth";
import { SEND_EMAIL, welcomeEmail, type SendEmail } from "./email";
import { JOB_ROLE_IDS } from "./job-roles";
import { allowAttempt, clientIp, forgiveAttempt, type Check } from "./rate-limit";
import { emailError, nameError, newPasswordError } from "./validate";

export type Role = "user" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string | null;
  joinedAt: string;
  avatarColor: string;
  jobRole: string | null;
}

/** `headers` carries the session cookie in, and the Set-Cookie header out. */
export interface AuthResult {
  user: SessionUser;
  headers: Headers;
}

export const INVITE_MS = 7 * 86_400_000;
export const inviteExpired = (invitedAt: Date, now = new Date()) => now.getTime() - invitedAt.getTime() >= INVITE_MS;
/** Only this hash is stored, so a copy of the database holds no usable invitation links. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

type UserRow = NonNullable<Awaited<ReturnType<PrismaService["user"]["findUnique"]>>>;

const toSessionUser = (u: UserRow): SessionUser => ({
  id: u.id,
  name: u.name || u.email,
  email: u.email,
  role: u.role,
  teamId: u.teamId,
  joinedAt: (u.joinedAt ?? u.createdAt).toISOString(),
  avatarColor: u.avatarColor,
  jobRole: u.jobRole ?? null,
});

const invalid = (message: string, field: string) => new ApiError("invalid_input", { message, field });

let dummyHash: Promise<string> | undefined;

@Injectable()
export class AuthService {
  private readonly log = new Logger("Auth");
  private readonly auth: Auth;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SEND_EMAIL) private readonly sendEmail: SendEmail,
  ) {
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) throw new Error("BETTER_AUTH_SECRET is not set.");
    if (process.env.APP_ENV !== "development" && secret.startsWith("change-me"))
      throw new Error("BETTER_AUTH_SECRET is still the example value. Set a long random one.");
    this.auth = createAuth(prisma, { secret, webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:3000", sendEmail });
  }

  private startSession(row: UserRow, password: string, headers: Headers): Promise<AuthResult> {
    return this.auth.api
      .signInEmail({ body: { email: row.email, password }, headers, returnHeaders: true })
      .then((res) => ({ user: toSessionUser(row), headers: res.headers }));
  }

  /** What the signup page shows for an invitation link. Used, replaced and revoked links match nothing. */
  async checkInvite(token: string): Promise<{ email: string }> {
    const row = await this.prisma.user.findUnique({ where: { inviteTokenHash: hashToken(token) } });
    if (!row) throw new ApiError("invite_invalid");
    if (inviteExpired(row.invitedAt!)) throw new ApiError("invite_expired");
    return { email: row.email };
  }

  /** `invite` is the token from an invitation link, or empty for a plain signup. */
  async signup(
    input: { name: string; email: string; password: string; invite?: string; jobRole?: string },
    headers: Headers,
  ): Promise<AuthResult> {
    const name = input.name.trim();
    const email = input.email.trim();
    const nameErr = nameError(name);
    if (nameErr) throw invalid(nameErr, "name");
    const emailErr = emailError(email);
    if (emailErr) throw invalid(emailErr, "email");
    const passwordErr = newPasswordError(input.password);
    if (passwordErr) throw invalid(passwordErr, "password");
    const jobRole = input.jobRole || null;
    if (jobRole && !JOB_ROLE_IDS.includes(jobRole)) throw invalid("Choose your role from the list.", "jobRole");

    const lower = email.toLowerCase();
    // Same shape as login: 5 per email + IP, so a stranger cannot block an invited person's signup.
    const ip = clientIp(headers);
    const checks: Check[] = [
      [`signup:pair:${lower}:${ip}`, 5],
      [`signup:ip:${ip}`, 30],
      [`signup:email:${lower}`, 20],
    ];
    if (!(await allowAttempt(this.prisma, checks))) throw new ApiError("too_many_attempts");

    // The manager account is made by a command, never by signup.
    if (lower === process.env.MANAGER_EMAIL?.trim().toLowerCase()) throw new ApiError("account_exists");

    const existing = await this.prisma.user.findUnique({ where: { email: lower } });
    const inviteHash = input.invite ? hashToken(input.invite) : null;
    const invited = existing?.status === "invited" ? existing : null;
    if (invited) {
      if (inviteExpired(invited.invitedAt!)) throw new ApiError("invite_expired");
      if (!inviteHash) throw new ApiError("invite_required");
      if (invited.inviteTokenHash !== inviteHash) throw new ApiError("invite_invalid");
    } else if (existing) throw new ApiError("account_exists");
    else if (inviteHash) throw new ApiError("invite_invalid");

    const id = invited?.id ?? randomUUID(); // ids are opaque strings; the credential account points at the same one
    const authAccounts = {
      create: {
        id: randomUUID(),
        providerId: "credential",
        accountId: id,
        password: await hashPassword(input.password),
      },
    };
    const joined = { name, jobRole, status: "active" as const, joinedAt: new Date(), authAccounts };
    let row: UserRow;
    try {
      row = invited
        ? // Claim the invited record, keeping its team and source. The token in `where` makes it single-use.
          await this.prisma.user.update({
            where: { id, status: "invited", inviteTokenHash: inviteHash! },
            data: { ...joined, inviteTokenHash: null },
          })
        : await this.prisma.user.create({ data: { id, email: lower, ...joined, source: "self_signup" } });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "P2002") throw new ApiError("account_exists"); // lost a race for the same email
      if (code === "P2025") throw new ApiError("invite_invalid"); // resent or revoked a moment ago
      throw e;
    }
    // A failed welcome email never stops a signup.
    await this.sendEmail(welcomeEmail(lower)).catch((e) => this.log.error(`Welcome email failed: ${e}`));
    return this.startSession(row, input.password, headers);
  }

  /** `role` is the login page used: "user" is /login, "admin" is /admin/login. */
  async login(input: { email: string; password: string }, headers: Headers, role: Role): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    if (emailError(email) || !input.password || input.password.length > 128) throw new ApiError("bad_credentials");

    // The 5-try lock counts email + IP together, so a stranger can only lock themselves out. The wider caps
    // (per IP, per email) slow down guessing across many emails or from many IPs.
    const ip = clientIp(headers);
    const emailKey = `login:email:${email}`;
    const pairKey = `login:pair:${email}:${ip}`;
    const ipKey = `login:ip:${ip}`;
    if (
      !(await allowAttempt(this.prisma, [
        [pairKey, 5],
        [ipKey, 30],
        [emailKey, 20],
      ]))
    )
      throw new ApiError("too_many_attempts");

    const row = await this.prisma.user.findUnique({
      where: { email },
      include: { authAccounts: { where: { providerId: "credential" } } },
    });
    const stored = row?.authAccounts[0]?.password;
    // Hash even when there is no password, so response time doesn't reveal which emails exist.
    const matches = await verifyPassword({
      hash: stored ?? (await (dummyHash ??= hashPassword(randomUUID()))),
      password: input.password,
    });
    if (!row || !stored || !matches || row.role !== role) throw new ApiError("bad_credentials");
    if (role === "user" && row.status === "deactivated") throw new ApiError("account_deactivated");
    if (role === "user" && row.status !== "active") throw new ApiError("bad_credentials");

    await forgiveAttempt(this.prisma, [emailKey, pairKey], ipKey);
    return this.startSession(row, input.password, headers);
  }

  /**
   * The signed-in person, with the account status re-checked every time. When Better Auth renews the session,
   * `onSetCookie` gets the new cookie lines: the caller must pass them to the browser or the login ends after 7 days.
   */
  async getSessionUser(headers: Headers, onSetCookie?: (cookies: string[]) => void): Promise<SessionUser | null> {
    const res = await this.auth.api.getSession({ headers, returnHeaders: true });
    const session = res.response;
    if (!session) return null;
    const cookies = res.headers.getSetCookie();
    if (cookies.length) onSetCookie?.(cookies);
    const row = await this.prisma.user.findUnique({ where: { id: session.user.id } });
    if (row && (row.role === "admin" || row.status === "active")) return toSessionUser(row);
    await this.prisma.authSession.deleteMany({ where: { userId: session.user.id } });
    return null;
  }

  /** The signed-in person changes their own job role. */
  async setJobRole(jobRole: string, headers: Headers): Promise<SessionUser> {
    if (!JOB_ROLE_IDS.includes(jobRole)) throw invalid("Choose your role from the list.", "jobRole");
    const user = await this.getSessionUser(headers);
    if (!user) throw new ApiError("not_logged_in");
    return toSessionUser(await this.prisma.user.update({ where: { id: user.id }, data: { jobRole } }));
  }

  /** Returns the headers that clear the cookie. */
  async logout(headers: Headers): Promise<Headers> {
    const res = await this.auth.api.signOut({ headers, returnHeaders: true });
    return res.headers;
  }

  /** Answers the same whether or not the account exists. Only accounts with a password get a link. */
  async requestReset(email: string, headers: Headers): Promise<void> {
    const lower = email.trim().toLowerCase();
    const emailErr = emailError(lower);
    if (emailErr) throw invalid(emailErr, "email");
    if (
      !(await allowAttempt(
        this.prisma,
        [
          [`reset:ip:${clientIp(headers)}`, 10],
          [`reset:email:${lower}`, 3],
        ],
        60,
      ))
    )
      throw new ApiError("too_many_attempts");
    const hasPassword = await this.prisma.authAccount.count({
      where: { user: { email: lower }, providerId: "credential", password: { not: null } },
    });
    if (!hasPassword) return;
    await this.auth.api
      .requestPasswordReset({ body: { email: lower } })
      .catch((e) => this.log.error(`Password reset request failed: ${e}`));
  }

  /** Whose reset link this is. Used, expired and made-up links throw `link_invalid`. */
  async checkReset(token: string): Promise<{ role: Role }> {
    const link = await this.prisma.authVerification.findFirst({
      where: { identifier: hashIdentifier(`reset-password:${token}`), expiresAt: { gt: new Date() } },
    });
    const row = link && (await this.prisma.user.findUnique({ where: { id: link.value } }));
    if (!row) throw new ApiError("link_invalid");
    return { role: row.role };
  }

  async resetPassword(token: string, password: string): Promise<{ role: Role }> {
    const passwordErr = newPasswordError(password);
    if (passwordErr) throw invalid(passwordErr, "password");
    const { role } = await this.checkReset(token);
    try {
      await this.auth.api.resetPassword({ body: { token, newPassword: password } });
    } catch (e) {
      if (e instanceof APIError) throw new ApiError("link_invalid"); // someone else used the link a moment ago
      throw e;
    }
    return { role };
  }
}
