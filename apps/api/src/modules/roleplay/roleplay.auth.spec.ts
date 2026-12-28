import { RoleplayController } from "./roleplay.controller";

describe("Role Play login", () => {
  it("lets only a signed-in learner use the routes", () => {
    expect(Reflect.getMetadata("auth:role", RoleplayController)).toBe("user");
  });
});
