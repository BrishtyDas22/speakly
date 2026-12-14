import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (...p: string[]) => JSON.parse(readFileSync(join(__dirname, ...p), "utf-8")) as { id: string }[];

describe("topic seed file", () => {
  const api = read("..", "..", "..", "prisma", "seed-data", "roleplay-topics.json");
  it("has unique ids and enough topics", () => {
    expect(new Set(api.map((t) => t.id)).size).toBe(api.length);
    expect(api.length).toBeGreaterThanOrEqual(200);
  });
  it("is identical to the engine's topics.json", () => {
    const engine = read("..", "..", "..", "..", "..", "services", "ai", "app", "roleplay", "topics.json");
    expect(api).toEqual(engine);
  });
});
