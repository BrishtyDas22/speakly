import { describe, expect, it } from "vitest";
import { grammarSnippets, type Part } from "./grammar-snippets";

const text = (parts: Part[]) => parts.map((p) => (p.marked ? `[${p.text}]` : p.text)).join(" ");

describe("grammarSnippets", () => {
  it("shows changes that are close together in one snippet", () => {
    const [only, ...rest] = grammarSnippets("because I did not sleep properly for many days".split(" "), [
      { at: 2, kind: "change", said: "did", fixed: "have" },
      { at: 4, kind: "change", said: "sleep", fixed: "slept" },
    ]);
    expect(rest).toHaveLength(0);
    expect(text(only.said)).toBe("because I [did] not [sleep] properly for");
    expect(text(only.correct)).toBe("because I [have] not [slept] properly for");
  });

  it("handles added and removed words, and keeps far changes apart", () => {
    const words = "I go to the the office and after many long hours I found bug".split(" ");
    const snippets = grammarSnippets(words, [
      { at: 3, kind: "remove", said: "the", fixed: "" },
      { at: 13, kind: "add", said: "", fixed: "a" },
    ]);
    expect(snippets.map((s) => text(s.correct))).toEqual(["go to the office", "I found [a] bug"]);
  });
});
