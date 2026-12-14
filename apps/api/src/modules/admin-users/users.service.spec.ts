import type { PrismaService } from "./prisma.service";
import { UsersService } from "./users.service";

const service = (team: object, user: object) => new UsersService({ team, user } as unknown as PrismaService);
const failsWith = (status: number) => expect.objectContaining({ status }) as unknown as Error;
const found = { findUnique: () => Promise.resolve({ id: "t1" }) };
const changes = (count: number) => ({ updateMany: jest.fn(() => Promise.resolve({ count })) });

it("moves only learners, never the admin", async () => {
  const user = changes(2);
  await service(found, user).setTeam(["u1", "u2"], "t1");
  expect(user.updateMany).toHaveBeenCalledWith({
    where: { id: { in: ["u1", "u2"] }, role: "user" },
    data: { teamId: "t1" },
  });
});

it("refuses an unknown team and changes nobody", async () => {
  const user = changes(1);
  const users = service({ findUnique: () => Promise.resolve(null) }, user);
  await expect(users.setTeam(["u1"], "nope")).rejects.toThrow(failsWith(404));
  expect(user.updateMany).not.toHaveBeenCalled();
});

it("answers 404 when no learner matched, or the team was deleted a moment ago", async () => {
  await expect(service(found, changes(0)).setTeam(["nope"], null)).rejects.toThrow(failsWith(404));
  const gone = { updateMany: () => Promise.reject(Object.assign(new Error("P2003"), { code: "P2003" })) };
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
