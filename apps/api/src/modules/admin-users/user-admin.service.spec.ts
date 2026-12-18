// Invite, resend, revoke, deactivate and reactivate, against the real test database.
// Runs only when DATABASE_URL_TEST is set. Deletes only the rows it made.
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { hashToken } from "../auth/auth.service";
import type { Email } from "../auth/email";
import { UserAdminService } from "./user-admin.service";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

const rejectsWith = (p: Promise<unknown>, code: string) =>
  expect(p).rejects.toMatchObject({ response: { error: { code } } });

suite("user admin", () => {
  process.env.DATABASE_URL = url;
  process.env.WEB_ORIGIN = "http://localhost:3000";
  process.env.MANAGER_EMAIL = "boss@useradmin.test";

  const prisma = new PrismaService();
  const sent: Email[] = [];
  let failMail = false;
  const service = new UserAdminService(prisma, (mail) =>
    failMail ? Promise.reject(new Error("provider down")) : Promise.resolve(sent.push(mail)),
  );

  const run = randomUUID().slice(0, 8);
  const mail = (who: string) => `${who}.${run}@useradmin.test`;
  const find = (email: string) => prisma.user.findUniqueOrThrow({ where: { email } });
  const tokenIn = (m: Email) => /invite=([\w-]+)/.exec(m.text)![1];

  afterAll(async () => {
    await prisma.team.deleteMany({ where: { name: { contains: run } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: `.${run}@useradmin.test` } } });
    await prisma.$disconnect();
  });

  const activeLearner = (who: string) =>
    prisma.user.create({ data: { id: randomUUID(), email: mail(who), name: who, status: "active" } });

  it("invites: stores only the hash of the token, and sends the link", async () => {
    const r = await service.invite({ email: mail("Inv").toUpperCase(), teamId: null });
    expect(r).toEqual({ email: mail("inv"), emailSent: true });
    const row = await find(mail("inv"));
    expect(row).toMatchObject({ status: "invited", source: "invite", name: "" });
    expect(row.inviteTokenHash).toBe(hashToken(tokenIn(sent.at(-1)!)));
  });

  it("the same email in other capitals is a duplicate, with the learner's id", async () => {
    const u = await activeLearner("dup");
    await expect(service.invite({ email: mail("DUP"), teamId: null })).rejects.toMatchObject({
      response: { error: { code: "user_exists", userId: u.id } },
    });
  });

  it("the manager's email is a duplicate without a link", async () => {
    await expect(service.invite({ email: "BOSS@useradmin.test", teamId: null })).rejects.toMatchObject({
      response: { error: { code: "user_exists" } },
    });
  });

  it("refuses a bad email and a missing team", async () => {
    await rejectsWith(service.invite({ email: "nope", teamId: null }), "invalid_input");
    await rejectsWith(service.invite({ email: mail("noteam"), teamId: "gone" }), "team_not_found");
  });

  it("a failed email still leaves the user invited", async () => {
    failMail = true;
    const r = await service.invite({ email: mail("fail"), teamId: null });
    failMail = false;
    expect(r.emailSent).toBe(false);
    expect((await find(mail("fail"))).status).toBe("invited");
  });

  it("resend replaces the token, so the old link dies", async () => {
    const before = (await find(mail("inv"))).inviteTokenHash;
    await service.resendInvite((await find(mail("inv"))).id);
    expect((await find(mail("inv"))).inviteTokenHash).not.toBe(before);
  });

  it("resend, revoke, deactivate and reactivate refuse the wrong status or the admin", async () => {
    const u = await activeLearner("wrong");
    await rejectsWith(service.resendInvite(u.id), "wrong_status");
    await rejectsWith(service.revokeInvite(u.id), "wrong_status");
    await rejectsWith(service.reactivate(u.id), "wrong_status");
    await rejectsWith(service.deactivate("no-such-id"), "user_not_found");
    const admin = await prisma.user.findFirst({ where: { role: "admin" } });
    if (admin) await rejectsWith(service.deactivate(admin.id), "user_not_found");
  });

  it("deactivate ends the sessions at once, reactivate restores the account", async () => {
    const u = await activeLearner("session");
    await prisma.authSession.create({
      data: { id: randomUUID(), userId: u.id, token: randomUUID(), expiresAt: new Date(Date.now() + 86_400_000) },
    });
    await service.deactivate(u.id);
    expect((await find(mail("session"))).status).toBe("deactivated");
    expect(await prisma.authSession.count({ where: { userId: u.id } })).toBe(0);
    await service.reactivate(u.id);
    expect((await find(mail("session"))).status).toBe("active");
  });

  it("revoke deletes the invited user", async () => {
    await service.revokeInvite((await find(mail("inv"))).id);
    expect(await prisma.user.count({ where: { email: mail("inv") } })).toBe(0);
  });

  it("invites into a team", async () => {
    const team = await prisma.team.create({ data: { name: `Team ${run}`, description: "" } });
    await service.invite({ email: mail("teamed"), teamId: team.id });
    expect((await find(mail("teamed"))).teamId).toBe(team.id);
  });
});
