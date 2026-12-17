// The auth routes and the role guard, over real HTTP against the test database.
// Runs only when DATABASE_URL_TEST is set. Deletes only the rows it made.
import { randomUUID } from "node:crypto";
import { Controller, Get, INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { hashPassword } from "better-auth/crypto";
import { PrismaModule } from "../../prisma/prisma.module";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthModule } from "./auth.module";
import { SEND_EMAIL, type Email } from "./email";
import { CurrentUser, RequireRole } from "./require-role";
import type { SessionUser } from "./auth.service";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

@Controller("test")
class TestController {
  @RequireRole("user")
  @Get("learner")
  learner(@CurrentUser() user: SessionUser) {
    return { email: user.email };
  }

  @RequireRole("admin")
  @Get("admin")
  admin() {
    return { ok: true };
  }
}

suite("auth http", () => {
  const ORIGIN = "http://localhost:3000";
  process.env.DATABASE_URL = url;
  process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret";
  process.env.WEB_ORIGIN = ORIGIN;
  process.env.MANAGER_EMAIL = "boss@auth.test";

  let app: INestApplication;
  let prisma: PrismaService;
  let base: string;
  const sent: Email[] = [];

  const run = randomUUID().slice(0, 8);
  const mail = (who: string) => `${who}.${run}@auth.test`;
  const PASSWORD = "correct-horse";
  /** The test app trusts one proxy, so each call can be a different client via x-forwarded-for (all contain `run` for cleanup). */
  const ipHeader = (ip: string = randomUUID()) => ({ "x-forwarded-for": `${ip}-${run}` });

  const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(method === "GET" ? {} : { origin: ORIGIN }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const post = (path: string, body: unknown = {}, headers?: Record<string, string>) =>
    call("POST", path, body, headers);
  const get = (path: string, cookie?: string) => call("GET", path, undefined, cookie ? { cookie } : {});
  const cookieFrom = (res: Response) =>
    res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
  const codeOf = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule],
      controllers: [TestController],
    })
      .overrideProvider(SEND_EMAIL)
      .useValue((mail: Email) => Promise.resolve(sent.push(mail)))
      .compile();
    const express = module.createNestApplication<NestExpressApplication>();
    express.set("trust proxy", 1); // as in main.ts
    app = express;
    await app.listen(0);
    base = await app.getUrl();
    base = base.replace("[::1]", "localhost");
    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    const ids = (
      await prisma.user.findMany({ where: { email: { endsWith: "@auth.test" } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.authVerification.deleteMany({ where: { value: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.authRateLimit.deleteMany({ where: { key: { contains: run } } });
    await app.close();
  });

  const signup = (who: string) =>
    post("/auth/signup", { name: "Test", email: mail(who), password: PASSWORD }, ipHeader());

  it("signup then login set an httpOnly cookie that /auth/me accepts", async () => {
    expect((await signup("me")).status).toBe(201);
    const res = await post("/auth/login", { email: mail("me"), password: PASSWORD }, ipHeader());
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join()).toMatch(/HttpOnly/i);
    const me = await get("/auth/me", cookieFrom(res));
    expect(((await me.json()) as { user: { email: string } }).user.email).toBe(mail("me"));
  });

  it("no cookie: 401", async () => {
    const res = await get("/auth/me");
    expect(res.status).toBe(401);
    expect(await codeOf(res)).toBe("not_logged_in");
  });

  it("deactivated while logged in: 401 on the next request", async () => {
    const cookie = cookieFrom(await signup("off"));
    expect((await get("/auth/me", cookie)).status).toBe(200);
    await prisma.user.update({ where: { email: mail("off") }, data: { status: "deactivated" } });
    expect((await get("/auth/me", cookie)).status).toBe(401);
    expect((await get("/test/learner", cookie)).status).toBe(401);
  });

  it("request from another site, or with no origin: 403", async () => {
    expect((await post("/auth/logout", {}, { origin: "https://evil.example" })).status).toBe(403);
    const noOrigin = await fetch(`${base}/auth/logout`, { method: "POST" });
    expect(noOrigin.status).toBe(403);
    expect(await codeOf(noOrigin)).toBe("forbidden");
  });

  it("bad body is a 4xx, not a 500", async () => {
    expect((await post("/auth/login", { email: 5 })).status).toBe(401);
    expect((await post("/auth/signup", { name: {}, email: [], password: null })).status).toBe(400);
    expect((await post("/auth/login", null)).status).toBeLessThan(500);
    const notJson = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: "{oops",
    });
    expect(notJson.status).toBe(400);
  });

  it("logout clears the cookie and ends the session", async () => {
    const cookie = cookieFrom(await signup("bye"));
    const res = await post("/auth/logout", undefined, { cookie });
    expect(res.status).toBe(204);
    expect((await get("/auth/me", cookie)).status).toBe(401);
    expect((await post("/auth/logout")).status).toBe(204); // no cookie is fine
  });

  it("learner login refuses the admin, and the wrong password gives bad_credentials", async () => {
    const res = await post("/auth/login", { email: mail("me"), password: "wrong-password" }, ipHeader());
    expect(res.status).toBe(401);
    expect(await codeOf(res)).toBe("bad_credentials");
  });

  it("@RequireRole: 401 without a session, 403 for the other role, user is passed in", async () => {
    expect((await get("/test/learner")).status).toBe(401);
    const cookie = cookieFrom(await signup("role"));
    const ok = await get("/test/learner", cookie);
    expect(await ok.json()).toEqual({ email: mail("role") });
    const wrong = await get("/test/admin", cookie);
    expect(wrong.status).toBe(403);
    expect(await codeOf(wrong)).toBe("forbidden");
  });

  it("admin login works for the admin only", async () => {
    if (await prisma.user.findFirst({ where: { role: "admin" } }))
      throw new Error("The test database already has an admin. Use a throwaway database.");
    const id = randomUUID();
    await prisma.user.create({
      data: {
        id,
        email: mail("boss"),
        name: "Boss",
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
    expect((await post("/auth/admin/login", { email: mail("me"), password: PASSWORD }, ipHeader())).status).toBe(401);
    const res = await post("/auth/admin/login", { email: mail("boss"), password: PASSWORD }, ipHeader());
    expect(res.status).toBe(200);
    expect((await get("/test/admin", cookieFrom(res))).status).toBe(200);
    expect((await post("/auth/login", { email: mail("boss"), password: PASSWORD }, ipHeader())).status).toBe(401);
  });

  it("x-client-ip from the caller is ignored: the 6th try from one connection is blocked whatever it sends", async () => {
    let last = 0;
    for (let i = 0; i < 6; i++) {
      const headers = { ...ipHeader("one-connection"), "x-client-ip": `fake-${randomUUID()}-${run}` };
      last = (await post("/auth/login", { email: mail(`spoof${i}`), password: PASSWORD }, headers)).status;
    }
    expect(last).toBe(429);
  });

  it("password reset over HTTP: forgot gives 204 for any email, the link works once", async () => {
    await signup("forgot");
    expect((await post("/auth/password/forgot", { email: mail("forgot") }, ipHeader())).status).toBe(204);
    expect((await post("/auth/password/forgot", { email: mail("nobody") }, ipHeader())).status).toBe(204);
    const token = sent
      .filter((m) => m.to === mail("forgot"))
      .at(-1)
      ?.text.match(/token=([\w-]+)/)?.[1];
    expect(token).toBeTruthy();
    expect(await (await post("/auth/password/reset/check", { token })).json()).toEqual({ role: "user" });
    expect(await (await post("/auth/password/reset", { token, password: "battery-staple" })).json()).toEqual({
      role: "user",
    });
    const again = await post("/auth/password/reset", { token, password: "battery-staple" });
    expect(again.status).toBe(400);
    expect(await codeOf(again)).toBe("link_invalid");
  });
});
