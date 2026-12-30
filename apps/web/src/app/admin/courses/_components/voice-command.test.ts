import { describe, expect, it } from "vitest";
import { answer, label, match, parseAssign, tellApart, type Target } from "./voice-command";

const courses = [
  { id: "c1", name: "Grammar: Tenses" },
  { id: "c2", name: "Grammar: Articles" },
  { id: "c3", name: "SQA English B1" },
  { id: "c4", name: "How to Apologise" },
];
const targets: Target[] = [
  { id: "u1", kind: "user", name: "Rahim Uddin" },
  { id: "u2", kind: "user", name: "Karim Ahmed" },
  { id: "u3", kind: "user", name: "Karim Hasan" },
  { id: "t1", kind: "team", name: "Team Falcon" },
];
const ids = (h: { choices: { id: string }[] }) => h.choices.map((c) => c.id);
const read = (text: string) => {
  const c = parseAssign(text, courses, targets)!;
  return { course: ids(c.course), targets: c.targets.map(ids) };
};

describe("parseAssign", () => {
  it("reads a course and a person", () => {
    expect(read("Assign the tense course to Rahim.")).toEqual({ course: ["c1"], targets: [["u1"]] });
  });

  it("reads a person first", () => {
    expect(read("please give Rahim the articles course")).toEqual({ course: ["c2"], targets: [["u1"]] });
  });

  it("reads several targets, and a course name with 'to' in it", () => {
    expect(read("assign how to apologise to Rahim and team Falcon")).toEqual({
      course: ["c4"],
      targets: [["u1"], ["t1"]],
    });
  });

  it("asks when two people fit, and finds nothing for a stranger", () => {
    expect(read("assign grammar tenses to Karim").targets).toEqual([["u2", "u3"]]);
    expect(read("assign grammar tenses to Sumon").targets).toEqual([[]]);
  });

  it("does not guess between two grammar courses", () => {
    expect(read("assign grammar to Rahim").course).toEqual(["c1", "c2"]);
  });

  it("ignores other sentences", () => {
    expect(parseAssign("delete the tense course", courses, targets)).toBeNull();
  });
});

describe("match and answer", () => {
  it("joins spelled letters", () => {
    expect(ids(match("s q a english b1", courses))).toEqual(["c3"]);
  });

  it("understands yes and no only", () => {
    expect([answer("Yes."), answer("cancel"), answer("yes but not Rahim")]).toEqual(["yes", "no", null]);
  });
});

describe("names that could be the wrong person", () => {
  it("does not trust a partial name, even when only one person is close", () => {
    expect(match("Rahim Khan", targets)).toMatchObject({ choices: [{ id: "u1" }], sure: false });
    expect(match("Rahim", targets)).toMatchObject({ choices: [{ id: "u1" }], sure: true });
  });

  it("shows the email only when two share a name", () => {
    const shown = tellApart([
      { id: "a", kind: "user", name: "Rahim Uddin", detail: "a@x.test" },
      { id: "b", kind: "user", name: "rahim uddin", detail: "b@x.test" },
      { id: "c", kind: "user", name: "Karim Hasan", detail: "c@x.test" },
    ]);
    expect(shown.map(label)).toEqual(["Rahim Uddin (a@x.test)", "rahim uddin (b@x.test)", "Karim Hasan"]);
    expect(match("Rahim", shown).sure).toBe(false);
  });
});
