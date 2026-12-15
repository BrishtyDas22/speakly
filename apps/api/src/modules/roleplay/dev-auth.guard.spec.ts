import type { ExecutionContext } from "@nestjs/common";
import { DevAuthGuard } from "./dev-auth.guard";
import type { PrismaService } from "./prisma.service";

const upsert = jest.fn().mockResolvedValue({ id: "u1", email: "a@b.co" });
const guard = new DevAuthGuard({ user: { upsert } } as unknown as PrismaService);

const context = (email?: string) => {
  const req: Record<string, unknown> = { headers: email ? { "x-dev-user-email": email } : {}, query: {} };
  return { ctx: { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext, req };
};

describe("DevAuthGuard", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
    upsert.mockClear();
  });

  it("refuses by default (ALLOW_DEV_AUTH not set), even outside production", async () => {
    delete process.env.ALLOW_DEV_AUTH;
    process.env.NODE_ENV = "staging";
    await expect(guard.canActivate(context("a@b.co").ctx)).rejects.toThrow();
    expect(upsert).not.toHaveBeenCalled(); // no user is created
  });

  it("refuses in production even when ALLOW_DEV_AUTH=1", async () => {
    process.env.ALLOW_DEV_AUTH = "1";
    process.env.NODE_ENV = "production";
    await expect(guard.canActivate(context("a@b.co").ctx)).rejects.toThrow();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("lets the learner in with ALLOW_DEV_AUTH=1 and a valid email", async () => {
    process.env.ALLOW_DEV_AUTH = "1";
    process.env.NODE_ENV = "development";
    const { ctx, req } = context("a@b.co");
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toEqual({ id: "u1", email: "a@b.co" });
  });

  it("refuses a missing or invalid email", async () => {
    process.env.ALLOW_DEV_AUTH = "1";
    await expect(guard.canActivate(context().ctx)).rejects.toThrow();
    await expect(guard.canActivate(context("nope").ctx)).rejects.toThrow();
  });
});
