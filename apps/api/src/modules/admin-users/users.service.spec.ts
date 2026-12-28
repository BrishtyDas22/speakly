import type { PrismaService } from "../../prisma/prisma.service";
import { UsersService } from "./users.service";

const service = (team: object, user: object) => new UsersService({ team, user } as unknown as PrismaService);
const failsWith = (status: number) => expect.objectContaining({ status }) as unknown as Error;
const found = { findUnique: () => Promise.resolve({ id: "t1" }) };
// `matching` is how many of the asked ids are real learners.
const changes = (matching: number) => ({
  count: jest.fn(() => Promise.resolve(matching)),
  updateMany: jest.fn(() => Promise.resolve({ count: matching })),
});

it("moves only learners, never the admin", async () => {
  const user = changes(2);
  await service(found, user).setTeam(["u1", "u2"], "t1");
  expect(user.updateMany).toHaveBeenCalledWith({
    where: { id: { in: ["u1", "u2"] }, role: "user" },
    data: { teamId: "t1" },
  });
});

it("moves nobody when one id is unknown or the admin", async () => {
  const user = changes(1);
  await expect(service(found, user).setTeam(["u1", "boss"], "t1")).rejects.toThrow(failsWith(404));
  expect(user.updateMany).not.toHaveBeenCalled();
});

it("counts a repeated id once", async () => {
  const user = changes(1);
  await service(found, user).setTeam(["u1", "u1"], "t1");
  expect(user.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["u1"] }, role: "user" }, data: { teamId: "t1" } });
});

it("refuses an unknown team and changes nobody", async () => {
  const user = changes(1);
  const users = service({ findUnique: () => Promise.resolve(null) }, user);
  await expect(users.setTeam(["u1"], "nope")).rejects.toThrow(failsWith(404));
  expect(user.updateMany).not.toHaveBeenCalled();
});

it("answers 404 when no learner matched, or the team was deleted a moment ago", async () => {
  await expect(service(found, changes(0)).setTeam(["nope"], null)).rejects.toThrow(failsWith(404));
  const gone = {
    count: () => Promise.resolve(1),
    updateMany: () => Promise.reject(Object.assign(new Error("P2003"), { code: "P2003" })),
  };
  await expect(service(found, gone).setTeam(["u1"], "t1")).rejects.toThrow(failsWith(404));
});

it("answers 404 for an unknown user, the admin, or someone else's report", async () => {
  const none = jest.fn(() => Promise.resolve(null));
  const users = new UsersService({
    user: { findFirst: none },
    report: { findFirst: none },
  } as unknown as PrismaService);
  await expect(users.detail("boss")).rejects.toThrow(failsWith(404));
  await expect(users.report("u1", "r1")).rejects.toThrow(failsWith(404));
  expect(none).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "boss", role: "user" } }));
  expect(none).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: "r1", userId: "u1", user: { role: "user" } } }),
  );
});

describe("Role Play report for the admin", () => {
  const sessions = (row: object | null) =>
    new UsersService({
      roleplaySession: { findFirst: jest.fn(() => Promise.resolve(row)) },
    } as unknown as PrismaService);

  it("answers 404 for a session that is not this learner's", async () => {
    await expect(sessions(null).roleplayResult("u1", "s9")).rejects.toThrow(failsWith(404));
  });

  it("returns the stored report, or PENDING while it is not built", async () => {
    const ready = await sessions({ status: "report_ready", report: { overall: 90 } }).roleplayResult("u1", "s1");
    expect(ready).toMatchObject({ status: "READY", report: { overall: 90 } });
    const partial = await sessions({ status: "report_partial", report: { overall: 70 } }).roleplayResult("u1", "s1");
    expect(partial.status).toBe("PARTIAL");
    const waiting = await sessions({ status: "assessing", report: null }).roleplayResult("u1", "s1");
    expect(waiting).toMatchObject({ status: "PENDING" });
  });
});
