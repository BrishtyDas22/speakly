import type { PrismaService } from "../../prisma/prisma.service";
import { TeamsService } from "./teams.service";
import type { UsersService } from "./users.service";

const service = (team: object) => new TeamsService({ team } as unknown as PrismaService, {} as UsersService);
const status = (code: number) => expect.objectContaining({ status: code }) as unknown as Error;
const others = [{ id: "t1", name: "Alpha" }];

it("refuses a name that differs only in capitals", async () => {
  const teams = service({ findMany: () => Promise.resolve(others) });
  await expect(teams.create({ name: "alpha", description: "" })).rejects.toThrow(status(409));
});

it("lets a team keep its own name in another case", async () => {
  const teams = service({
    findMany: () => Promise.resolve(others),
    update: () => Promise.resolve({ id: "t1", name: "ALPHA" }),
  });
  await expect(teams.update("t1", { name: "ALPHA", description: "" })).resolves.toEqual({ id: "t1", name: "ALPHA" });
});

it("turns database errors into 409 and 404", async () => {
  const fails = (code: string) => () => Promise.reject(Object.assign(new Error(code), { code }));
  const teams = service({ findMany: () => Promise.resolve([]), create: fails("P2002"), update: fails("P2025") });
  await expect(teams.create({ name: "Beta", description: "" })).rejects.toThrow(status(409));
  await expect(teams.update("nope", { name: "Beta", description: "" })).rejects.toThrow(status(404));
  await expect(service({ deleteMany: () => Promise.resolve({ count: 0 }) }).remove("nope")).rejects.toThrow(
    status(404),
  );
});
