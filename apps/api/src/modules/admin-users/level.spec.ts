import { ieltsToCefr } from "./level";

// Drift guard: level.ts copies ieltsToCefr from apps/web/src/lib/level.ts. These cases are the
// edges from that file's test (apps/web/src/lib/level.test.ts); change both together.
it.each([
  [0, "A1"],
  [2.5, "A1"],
  [3, "A2"],
  [3.5, "A2"],
  [4, "B1"],
  [5, "B1"],
  [5.5, "B2"],
  [6.5, "B2"],
  [7, "C1"],
  [8, "C1"],
  [8.5, "C2"],
  [9, "C2"],
])("maps band %s to %s", (band, level) => {
  expect(ieltsToCefr(band)).toBe(level);
});
