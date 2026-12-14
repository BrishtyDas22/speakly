import { parseTeamInput } from "./team-input";

it("trims", () =>
  expect(parseTeamInput({ name: "  Alpha ", description: " x " })).toEqual({ name: "Alpha", description: "x" }));

it.each([
  [{ name: "A" }, "name"],
  [{ name: "x".repeat(51) }, "name"],
  [{ name: "Alpha", description: "x".repeat(201) }, "description"],
  [null, "name"],
])("rejects %j", (body, field) => {
  const error = expect.objectContaining({ field }) as unknown;
  expect(() => parseTeamInput(body)).toThrow(
    expect.objectContaining({ response: expect.objectContaining({ error }) as unknown }) as Error,
  );
});
