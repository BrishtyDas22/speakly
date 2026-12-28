import { describe, expect, it } from "vitest";
import { linkerReport } from "./linking-words";

describe("linkerReport", () => {
  it("sorts linking words into basic and strong, longest match first", () => {
    const r = linkerReport(["So we checked, and then, as a  result, we waited. Android is fine, so go."]);
    expect(r.basic).toEqual([
      { word: "so", count: 2 },
      { word: "and", count: 1 },
      { word: "then", count: 1 },
    ]);
    expect(r.strong).toEqual([{ word: "as a result", count: 1 }]);
    expect(r.tips).toHaveLength(1);
    expect(r.tips[0]).toContain("“so”");
  });

  it("suggests a reason or example when there is no strong linker", () => {
    expect(linkerReport(["I agree."]).tips[0]).toContain("because");
  });
});
