// Signup and login decision tables, reset flow and rate limits, against the real test database.
// Runs only when DATABASE_URL_TEST is set. Deletes only the rows it made.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { ApiError } from "./auth.errors";
import type { Email } from "./email";
import { AuthService, hashToken, type Role } from "./auth.service";
import { purgeExpired } from "./rate-limit";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

const rejectsWith = (p: Promise<unknown>, code: string) =>
  expect(p).rejects.toMatchObject({ response: { error: { code } } });

suite("auth", () => {
  const MANAGER = "boss@auth.test";
  process.env.DATABASE_URL = url;
  process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret";
  process.env.WEB_ORIGIN = "http://localhost:3000";
  process.env.MANAGER_EMAIL = MANAGER;

  const prisma = new PrismaService();
  const sent: Email[] = [];
  const service = new AuthService(prisma, (mail) => Promise.resolve(sent.push(mail)));

  const run = randomUUID().slice(0, 8);
  const mail = (who: string) => `${who}.${run}@auth.test`;
  const from = (ip: string = randomUUID()) => new Headers({ "x-client-ip": `${ip}-${run}` });
  const PASSWORD = "correct-horse";
  const NEW_PASSWORD = "battery-staple";

  // The manager email is the same in every run, so its signup counter (a row this suite makes) must start empty.
  const clearManagerKey = () => prisma.authRateLimit.deleteMany({ where: { key: `signup:email:${MANAGER}` } });
  beforeAll(clearManagerKey);

  afterAll(async () => {
    await clearManagerKey();
    const ids = (
      await prisma.user.findMany({ where: { email: { endsWith: "@auth.test" } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.authVerification.deleteMany({ where: { value: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } }); // sessions and accounts go with them
    await prisma.authRateLimit.deleteMany({ where: { key: { contains: run } } });
    await prisma.$disconnect();
  });

  const newLearner = (who: string) =>
    service.signup({ name: "Test Learner", email: mail(who), password: PASSWORD }, from());
  /** Request headers carrying the cookie a response set. */
  const withCookie = (res: Headers) =>
    new Headers({
      cookie: res
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; "),
    });
  const invitedRow = (email: string, daysAgo: number, token = randomUUID()) =>
    prisma.user.create({
      data: {
        email,
        status: "invited",
        source: "invite",
        invitedAt: new Date(Date.now() - daysAgo * 86_400_000),
        inviteTokenHash: hashToken(token),
      },
    });
  const login = (email: string, password = PASSWORD, role: Role = "user") =>
    service.login({ email, password }, from(), role);
  const loginCode = (email: string, password = PASSWORD, role: Role = "user") =>
    rejectsWith(login(email, password, role), "bad_credentials");

  it("proves Better Auth uses our table names: session, account and reset rows land in the Auth* tables", async () => {
    const r = await newLearner("tables");
    expect(await prisma.authSession.count({ where: { userId: r.user.id } })).toBe(1);
    expect(await prisma.authAccount.count({ where: { userId: r.user.id, providerId: "credential" } })).toBe(1);
    await service.requestReset(mail("tables"), from());
    expect(await prisma.authVerification.count({ where: { value: r.user.id } })).toBe(1);
  });

  it("new email: creates an active self-signup learner with a session cookie", async () => {
    const r = await service.signup(
      { name: "  New Person ", email: `  New.${run}@Auth.Test `, password: PASSWORD },
      from(),
    );
    const row = await prisma.user.findUniqueOrThrow({ where: { id: r.user.id }, include: { authAccounts: true } });
    expect(row).toMatchObject({
      name: "New Person",
      email: `new.${run}@auth.test`,
      status: "active",
      source: "self_signup",
      teamId: null,
      role: "user",
    });
    expect(row.authAccounts[0].password).not.toContain(PASSWORD);
    const cookie = r.headers.getSetCookie().join();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(await service.getSessionUser(withCookie(r.headers))).toMatchObject({ id: r.user.id, role: "user" });
  });

  it("job role: kept at signup, changeable later, unknown values refused", async () => {
    const r = await service.signup(
      { name: "Role User", email: mail("role"), password: PASSWORD, jobRole: "sqa" },
      from(),
    );
    expect(r.user.jobRole).toBe("sqa");
    const cookie = withCookie(r.headers);
    expect(await service.setJobRole("development", cookie)).toMatchObject({ jobRole: "development" });
    await rejectsWith(service.setJobRole("pilot", cookie), "invalid_input");
  });

  it("existing email, any case: refused (active)", async () => {
    await newLearner("taken");
    await rejectsWith(
      service.signup({ name: "X", email: mail("TAKEN"), password: PASSWORD }, from()),
      "account_exists",
    );
  });

  it("existing email: refused (deactivated)", async () => {
    const r = await newLearner("gone");
    await prisma.user.update({ where: { id: r.user.id }, data: { status: "deactivated" } });
    await rejectsWith(service.signup({ name: "X", email: mail("gone"), password: PASSWORD }, from()), "account_exists");
  });

  it("invited email without the link: refused, no change", async () => {
    const row = await invitedRow(mail("invited"), 2);
    await rejectsWith(
      service.signup({ name: "X", email: mail("invited"), password: PASSWORD }, from()),
      "invite_required",
    );
    expect(await prisma.authAccount.count({ where: { userId: row.id } })).toBe(0);
  });

  it("invited email with the right link: claims the record, keeps its source, link works once", async () => {
    const token = randomUUID();
    const row = await invitedRow(mail("claim"), 1, token);
    expect(await service.checkInvite(token)).toEqual({ email: mail("claim") });
    const r = await service.signup(
      { name: "Claimed", email: mail("claim"), password: PASSWORD, invite: token },
      from(),
    );
    expect(r.user.id).toBe(row.id);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: row.id } })).toMatchObject({
      status: "active",
      source: "invite",
      inviteTokenHash: null,
      name: "Claimed",
    });
    await rejectsWith(service.checkInvite(token), "invite_invalid");
  });

  it("invited email with a wrong link, or a link for an unknown email: refused", async () => {
    await invitedRow(mail("wronglink"), 1);
    await rejectsWith(
      service.signup({ name: "X", email: mail("wronglink"), password: PASSWORD, invite: "wrong" }, from()),
      "invite_invalid",
    );
    await rejectsWith(
      service.signup({ name: "X", email: mail("nobody-invite"), password: PASSWORD, invite: "wrong" }, from()),
      "invite_invalid",
    );
  });

  it("expired invitation: refused", async () => {
    const token = randomUUID();
    await invitedRow(mail("expired"), 8, token);
    await rejectsWith(
      service.signup({ name: "X", email: mail("expired"), password: PASSWORD }, from()),
      "invite_expired",
    );
    await rejectsWith(service.checkInvite(token), "invite_expired");
  });

  it("manager email cannot be taken through signup", async () => {
    await rejectsWith(service.signup({ name: "X", email: MANAGER, password: PASSWORD }, from()), "account_exists");
    expect(await prisma.user.count({ where: { email: MANAGER } })).toBe(0);
  });

  it("a user with no password gets bad_credentials", async () => {
    await prisma.user.create({ data: { email: mail("seeded"), name: "Seeded" } });
    await loginCode(mail("seeded"));
  });

  it("two signups at once for one email: one wins", async () => {
    const both = await Promise.allSettled([newLearner("race"), newLearner("race")]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const lost = both.find((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(lost?.reason).toBeInstanceOf(ApiError);
    expect(lost?.reason).toMatchObject({ response: { error: { code: "account_exists" } } });
  });

  it("an email Better Auth would refuse is rejected before any account is created", async () => {
    for (const email of [mail("trailing.dot").replace("@", ".@"), mail("double..dot")]) {
      await expect(service.signup({ name: "X", email, password: PASSWORD }, from())).rejects.toMatchObject({
        response: { error: { code: "invalid_input", field: "email" } },
      });
      expect(await prisma.user.count({ where: { email: email.toLowerCase() } })).toBe(0);
    }
  });

  it("checks name, email and password with the field", async () => {
    const bad = (over: object) =>
      service.signup({ name: "N", email: mail("valid"), password: PASSWORD, ...over }, from());
    await expect(bad({ name: "  " })).rejects.toMatchObject({
      response: { error: { code: "invalid_input", message: "Enter your name.", field: "name" } },
    });
    await expect(bad({ email: "nope" })).rejects.toMatchObject({
      response: { error: { message: "Enter a valid email address.", field: "email" } },
    });
    await expect(bad({ password: "1234567" })).rejects.toMatchObject({
      response: { error: { message: "Password must be at least 8 characters.", field: "password" } },
    });
    await expect(bad({ password: "x".repeat(129) })).rejects.toMatchObject({
      response: { error: { message: "Password must be 128 characters or fewer." } },
    });
  });

  it("correct password, active: session created, email case ignored", async () => {
    await newLearner("login");
    const r = await login(` ${mail("LOGIN")} `);
    expect(await service.getSessionUser(withCookie(r.headers))).toMatchObject({ email: mail("login") });
  });

  it("unknown email, wrong password, invited: same generic error", async () => {
    await newLearner("generic");
    await invitedRow(mail("nopassword"), 1);
    await loginCode(mail("nobody"));
    await loginCode(mail("generic"), "wrong-password");
    await loginCode(mail("nopassword"));
  });

  it("deactivated: message only after the correct password, and the open session dies", async () => {
    const r = await newLearner("off");
    await prisma.user.update({ where: { id: r.user.id }, data: { status: "deactivated" } });
    await loginCode(mail("off"), "wrong-password");
    await rejectsWith(login(mail("off")), "account_deactivated");
    expect(await service.getSessionUser(withCookie(r.headers))).toBeNull();
    expect(await prisma.authSession.count({ where: { userId: r.user.id } })).toBe(0);
  });

  describe("admin", () => {
    const adminMail = `boss.${run}@auth.test`;
    beforeAll(async () => {
      const existing = await prisma.user.findFirst({ where: { role: "admin" } });
      if (existing)
        throw new Error("The test database already has an admin; only one is allowed. Use a throwaway database.");
      const id = randomUUID(); // Better Auth only accepts a credential account whose accountId is the user's id
      await prisma.user.create({
        data: {
          id,
          email: adminMail,
          name: "The Boss",
          role: "admin",
          authAccounts: {
            create: {
              id: randomUUID(),
              providerId: "credential",
              accountId: id,
              password: await hashPassword(PASSWORD),
            },
          },
        },
      });
    });

    it("admin login: the manager gets a session, and is refused at the learner login", async () => {
      const r = await login(adminMail, PASSWORD, "admin");
      expect(await service.getSessionUser(withCookie(r.headers))).toMatchObject({ role: "admin" });
      await loginCode(adminMail);
    });

    it("admin login: wrong password, learners of any status, unknown email get the generic error", async () => {
      await newLearner("notadmin");
      const off = await newLearner("notadmin-off");
      await prisma.user.update({ where: { id: off.user.id }, data: { status: "deactivated" } });
      await invitedRow(mail("notadmin-invited"), 1);
      await loginCode(adminMail, "wrong-password", "admin");
      for (const who of ["notadmin", "notadmin-off", "notadmin-invited", "nobody-admin"])
        await loginCode(mail(who), PASSWORD, "admin");
    });

    it("admin login: blocks the 6th try from one IP", async () => {
      const ip = from();
      const again = () => service.login({ email: mail("admin-limited"), password: PASSWORD }, ip, "admin");
      for (let i = 0; i < 5; i++) await again().catch(() => undefined);
      await rejectsWith(again(), "too_many_attempts");
    });

    it("reset link: the manager is told apart, so the page can link to /admin/login", async () => {
      expect(await service.checkReset(await resetToken(adminMail))).toEqual({ role: "admin" });
    });
  });

  it("logout ends the session and clears the cookie", async () => {
    const r = await newLearner("bye");
    const cleared = await service.logout(withCookie(r.headers));
    expect(cleared.getSetCookie().join()).toMatch(/Max-Age=0/i);
    expect(await service.getSessionUser(withCookie(r.headers))).toBeNull();
  });

  it("blocks the 6th try on one email from one IP, even with the right password", async () => {
    await newLearner("limited");
    const ip = from();
    const again = (password: string) => service.login({ email: mail("limited"), password }, ip, "user");
    for (let i = 0; i < 5; i++) await rejectsWith(again("wrong-password"), "bad_credentials");
    await rejectsWith(again(PASSWORD), "too_many_attempts");
  });

  it("a stranger's wrong passwords do not lock the real owner out", async () => {
    await newLearner("target");
    for (let i = 0; i < 5; i++) await loginCode(mail("target"), "wrong-password"); // each from a new IP
    await rejectsWith(
      service.login({ email: mail("target"), password: "wrong" }, from("same"), "user"),
      "bad_credentials",
    );
    await login(mail("target")); // the owner, from another IP, still gets in
  });

  it("requests refused by the per-IP lock do not count against the email", async () => {
    await newLearner("hammered");
    const ip = from();
    for (let i = 0; i < 5; i++)
      await rejectsWith(
        service.login({ email: mail("hammered"), password: "wrong-pass" }, ip, "user"),
        "bad_credentials",
      );
    for (let i = 0; i < 20; i++)
      await rejectsWith(
        service.login({ email: mail("hammered"), password: "wrong-pass" }, ip, "user"),
        "too_many_attempts",
      );
    await expect(login(mail("hammered"))).resolves.toBeDefined();
  });

  it("blocks the 21st try on one email from many IPs", async () => {
    await newLearner("spread");
    for (let i = 0; i < 20; i++) await loginCode(mail("spread"), "wrong-password");
    await rejectsWith(login(mail("spread")), "too_many_attempts");
  }, 60_000);

  it("blocks the 31st try from one IP across emails, not the 30th", async () => {
    const ip = from("203.0.113.7");
    const tryEmail = (i: number) => service.login({ email: mail(`ip${i}`), password: PASSWORD }, ip, "user");
    for (let i = 0; i < 30; i++) await rejectsWith(tryEmail(i), "bad_credentials");
    await rejectsWith(tryEmail(30), "too_many_attempts");
  }, 60_000);

  it("signup: 5 tries per email + IP, and a stranger cannot block the real person", async () => {
    await newLearner("signup-taken");
    const ip = from();
    const again = () => service.signup({ name: "Test Learner", email: mail("signup-taken"), password: PASSWORD }, ip);
    for (let i = 0; i < 5; i++) await again().catch(() => undefined);
    await rejectsWith(again(), "too_many_attempts");
    const other = from(); // the same email from another IP is not blocked by the first IP's tries
    await expect(
      service.signup({ name: "Test Learner", email: mail("signup-taken"), password: PASSWORD }, other),
    ).rejects.not.toMatchObject({ response: { error: { code: "too_many_attempts" } } });
  });

  it("purgeExpired deletes finished windows and keeps running ones", async () => {
    const past = `purge-old-${run}`;
    const live = `purge-live-${run}`;
    await prisma.authRateLimit.createMany({
      data: [
        { key: past, count: 3, resetAt: new Date(Date.now() - 1000) },
        { key: live, count: 3, resetAt: new Date(Date.now() + 600_000) },
      ],
    });
    await purgeExpired(prisma);
    expect(await prisma.authRateLimit.count({ where: { key: past } })).toBe(0);
    expect(await prisma.authRateLimit.count({ where: { key: live } })).toBe(1);
  });

  it("successful logins do not use up the limit", async () => {
    await newLearner("regular");
    const ip = from();
    for (let i = 0; i < 7; i++) await service.login({ email: mail("regular"), password: PASSWORD }, ip, "user");
  });

  const mailsTo = (email: string) => sent.filter((m) => m.to.toLowerCase() === email.toLowerCase());
  /** Asks for a reset and returns the token from the emailed link. */
  const resetToken = async (email: string) => {
    await service.requestReset(email, from());
    const token = mailsTo(email)
      .at(-1)
      ?.text.match(/\/reset-password\?token=([\w-]+)/)?.[1];
    if (!token) throw new Error("no reset link was sent");
    return token;
  };

  it("signup sends a welcome email", async () => {
    await newLearner("welcome");
    expect(mailsTo(mail("welcome")).map((m) => m.subject)).toEqual(["Welcome to Speakly"]);
  });

  it("signup succeeds when the email cannot be sent", async () => {
    const broken = new AuthService(prisma, () => Promise.reject(new Error("provider down")));
    await broken.signup({ name: "X", email: mail("nomail"), password: PASSWORD }, from());
  });

  it("reset request: same answer for any email, a link only for accounts with a password", async () => {
    await newLearner("forgot");
    await invitedRow(mail("forgot-invited"), 1);
    for (const who of ["forgot", "forgot-invited", "forgot-nobody"])
      await expect(service.requestReset(mail(who), from())).resolves.toBeUndefined();
    expect(mailsTo(mail("forgot")).map((m) => m.subject)).toContain("Reset your Speakly password");
    for (const who of ["forgot-invited", "forgot-nobody"]) expect(mailsTo(mail(who))).toEqual([]);
    await expect(service.requestReset("nope", from())).rejects.toMatchObject({
      response: { error: { code: "invalid_input", field: "email" } },
    });
  });

  it("reset link: sets the new password, ends old sessions, works once", async () => {
    const r = await newLearner("reset");
    const token = await resetToken(mail("RESET"));
    expect(await service.checkReset(token)).toEqual({ role: "user" });
    await expect(service.resetPassword(token, "1234567")).rejects.toMatchObject({
      response: { error: { code: "invalid_input", field: "password" } },
    });
    expect(await service.resetPassword(token, NEW_PASSWORD)).toEqual({ role: "user" });
    expect(await service.getSessionUser(withCookie(r.headers))).toBeNull();
    await loginCode(mail("reset"));
    await login(mail("reset"), NEW_PASSWORD);
    await rejectsWith(service.resetPassword(token, "another-password"), "link_invalid");
    await rejectsWith(service.checkReset(token), "link_invalid");
  });

  it("reset link: a successful reset cancels the older links", async () => {
    await newLearner("two-links");
    const older = await resetToken(mail("two-links"));
    const newer = await resetToken(mail("two-links"));
    await service.resetPassword(newer, NEW_PASSWORD);
    await rejectsWith(service.resetPassword(older, "another-password"), "link_invalid");
  });

  it("reset link: expires after 1 hour, and made-up tokens are refused", async () => {
    const r = await newLearner("late");
    const token = await resetToken(mail("late"));
    const row = await prisma.authVerification.findFirstOrThrow({ where: { value: r.user.id } });
    expect(Math.abs(row.expiresAt.getTime() - Date.now() - 3_600_000)).toBeLessThan(120_000);
    await prisma.authVerification.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    for (const bad of [token, "made-up", ""])
      await rejectsWith(service.resetPassword(bad, NEW_PASSWORD), "link_invalid");
  });

  it("blocks the 4th reset request per email, and the 11th per IP", async () => {
    for (let i = 0; i < 3; i++) await service.requestReset(mail("reset-limited"), from());
    await rejectsWith(service.requestReset(mail("reset-limited"), from()), "too_many_attempts");
    const ip = from();
    for (let i = 0; i < 10; i++) await service.requestReset(mail(`reset-ip${i}`), ip);
    await rejectsWith(service.requestReset(mail("reset-ip10"), ip), "too_many_attempts");
  });

  it("a reset request refused by the per-IP lock does not count against the email", async () => {
    const ip = from();
    for (let i = 0; i < 10; i++) await service.requestReset(mail(`reset-burn${i}`), ip);
    for (let i = 0; i < 3; i++) await rejectsWith(service.requestReset(mail("reset-victim"), ip), "too_many_attempts");
    await expect(service.requestReset(mail("reset-victim"), from())).resolves.toBeUndefined();
  });

  it("reset link: the database holds a hash, not the token", async () => {
    const r = await newLearner("hashed");
    const token = await resetToken(mail("hashed"));
    const rows = await prisma.authVerification.findMany({ where: { value: r.user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].identifier).not.toContain(token);
    expect(await prisma.authVerification.count({ where: { identifier: { contains: token } } })).toBe(0);
    expect(await service.resetPassword(token, NEW_PASSWORD)).toEqual({ role: "user" });
  });
});
