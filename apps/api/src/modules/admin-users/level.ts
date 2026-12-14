import type { Cefr } from "../../generated/prisma/client";

// Same thresholds as ieltsToCefr in apps/web/src/lib/level.ts.
export function ieltsToCefr(band: number): Cefr {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  return band >= 3 ? "A2" : "A1";
}
