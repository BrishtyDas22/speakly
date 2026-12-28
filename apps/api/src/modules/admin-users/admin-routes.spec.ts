// The admin routes need an admin session. Fake AuthService and services: no database needed.
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AuthService, type SessionUser } from "../auth/auth.service";
import { TeamsController } from "./teams.controller";
import { TeamsService } from "./teams.service";
import { UserAdminService } from "./user-admin.service";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

let session: Partial<SessionUser> | null = null;
let app: INestApplication;
let base: string;

beforeAll(async () => {
  process.env.WEB_ORIGIN = "http://localhost:3000";
  const moduleRef = await Test.createTestingModule({
    controllers: [UsersController, TeamsController],
    providers: [
      { provide: UsersService, useValue: { list: () => ({ users: [], teams: [] }), setTeam: () => undefined } },
      {
        provide: UserAdminService,
        useValue: Object.fromEntries(
          ["invite", "resendInvite", "revokeInvite", "deactivate", "reactivate"].map((m) => [m, () => ({})]),
        ),
      },
      { provide: TeamsService, useValue: { list: () => ({ teams: [], users: [] }) } },
      { provide: AuthService, useValue: { getSessionUser: () => Promise.resolve(session) } },
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  base = await app.getUrl();
});

afterAll(() => app.close());

const call = (method: string, path: string, origin = "http://localhost:3000") =>
  fetch(base.replace("[::1]", "localhost") + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify({ email: "a@b.test", userIds: ["u1"], teamId: null }),
  }).then((r) => r.status);

it.each([
  ["GET", "/admin/users"],
  ["GET", "/admin/teams"],
  ["PUT", "/admin/users/team"],
  ["POST", "/admin/users"],
  ["POST", "/admin/users/u1/resend-invite"],
  ["DELETE", "/admin/users/u1/invite"],
  ["POST", "/admin/users/u1/deactivate"],
  ["POST", "/admin/users/u1/reactivate"],
])("%s %s: no session is 401, a learner is 403, the admin gets in", async (method, path) => {
  session = null;
  expect(await call(method, path)).toBe(401);
  session = { role: "user" };
  expect(await call(method, path)).toBe(403);
  session = { role: "admin" };
  expect(await call(method, path)).toBeLessThan(300);
});

it("a change from another site is refused even for the admin", async () => {
  session = { role: "admin" };
  expect(await call("PUT", "/admin/users/team", "https://evil.test")).toBe(403);
});
