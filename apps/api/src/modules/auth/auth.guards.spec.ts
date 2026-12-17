// RoleGuard, OriginGuard and requestHeaders with a fake AuthService: no database needed.
import type { ExecutionContext, HttpException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { AuthService, Role, SessionUser } from "./auth.service";
import { OriginGuard } from "./origin.guard";
import { requestHeaders } from "./request-headers";
import { RoleGuard } from "./require-role";

const ORIGIN = "http://localhost:3000";
const user = (role: Role) => ({ id: "u1", role }) as SessionUser;

const ctx = (req: object, res: object = { append: jest.fn() }) =>
  ({
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  }) as unknown as ExecutionContext;

const status = (fn: () => unknown) =>
  Promise.resolve()
    .then(fn)
    .then(
      () => 200,
      (e: HttpException) => e.getStatus(),
    );

describe("RoleGuard", () => {
  const guard = (session: SessionUser | null, needed: Role = "admin") =>
    new RoleGuard(
      { getAllAndOverride: () => needed } as unknown as Reflector,
      {
        getSessionUser: () => Promise.resolve(session),
      } as unknown as AuthService,
    );

  it("401 without a session", async () => {
    expect(await status(() => guard(null).canActivate(ctx({ headers: {} })))).toBe(401);
  });

  it("403 for the wrong role", async () => {
    expect(await status(() => guard(user("user")).canActivate(ctx({ headers: {} })))).toBe(403);
  });

  it("sets req.user for the right role", async () => {
    const req: { headers: object; user?: SessionUser } = { headers: {} };
    expect(await guard(user("admin")).canActivate(ctx(req))).toBe(true);
    expect(req.user).toEqual(user("admin"));
  });

  it("passes on the renewed cookie", async () => {
    const res = { append: jest.fn() };
    const auth = {
      getSessionUser: (_h: Headers, cb: (c: string[]) => void) => (cb(["a=1"]), Promise.resolve(user("admin"))),
    };
    await new RoleGuard(
      { getAllAndOverride: () => "admin" } as unknown as Reflector,
      auth as unknown as AuthService,
    ).canActivate(ctx({ headers: {} }, res));
    expect(res.append).toHaveBeenCalledWith("set-cookie", ["a=1"]);
  });
});

describe("OriginGuard", () => {
  const run = (method: string, origin?: string) => {
    process.env.WEB_ORIGIN = ORIGIN;
    return status(() => new OriginGuard().canActivate(ctx({ method, headers: origin ? { origin } : {} })));
  };

  it("lets GET through", async () => expect(await run("GET")).toBe(200));
  it("403 for POST from another origin", async () => expect(await run("POST", "https://evil.test")).toBe(403));
  it("403 for POST without origin", async () => expect(await run("POST")).toBe(403));
  it("lets POST from our origin through", async () => expect(await run("POST", ORIGIN)).toBe(200));
});

describe("requestHeaders", () => {
  it("replaces a caller's x-client-ip with req.ip", () => {
    const h = requestHeaders({ headers: { "x-client-ip": "6.6.6.6", cookie: "s=1" }, ip: "1.2.3.4" } as never);
    expect(h.get("x-client-ip")).toBe("1.2.3.4");
    expect(h.get("cookie")).toBe("s=1");
  });
});
