// Rules that need no database, so they run in CI too.
import { hashToken, inviteExpired } from "./auth.service";
import { clientIp } from "./rate-limit";
import { emailError, nameError, newPasswordError, teamDescriptionError, teamNameError } from "./validate";

describe("inviteExpired", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  it("is false before 7 days and true from 7 days on", () => {
    expect(inviteExpired(new Date("2026-12-08T00:00:00.001Z"), now)).toBe(false);
    expect(inviteExpired(new Date("2026-12-08T00:00:00Z"), now)).toBe(true);
  });
});

describe("hashToken", () => {
  it("is stable and does not contain the token", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toContain("abc");
  });
});

describe("clientIp", () => {
  it("reads x-client-ip only, never x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-client-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "9.9.9.9" }))).toBe("unknown");
  });
});

describe("emailError", () => {
  it.each(["rahim@gmail.com", " Rahim.U+tag@mail.example.co ", "o'neil@example.com"])("accepts %s", (e) =>
    expect(emailError(e)).toBeNull(),
  );
  it.each(["rahim.@gmail.com", "rahim..u@gmail.com", ".rahim@gmail.com", "nope", "a@b", "a b@c.com", ""])(
    "refuses %j",
    (e) => expect(emailError(e)).not.toBeNull(),
  );
  it("refuses more than 254 characters", () => expect(emailError(`${"a".repeat(250)}@b.com`)).not.toBeNull());
});

describe("other field rules", () => {
  it("name: 1 to 120 characters", () => {
    expect(nameError("  ")).not.toBeNull();
    expect(nameError("x".repeat(120))).toBeNull();
    expect(nameError("x".repeat(121))).not.toBeNull();
  });
  it("password: 8 to 128 characters", () => {
    expect(newPasswordError("1234567")).not.toBeNull();
    expect(newPasswordError("12345678")).toBeNull();
    expect(newPasswordError("x".repeat(129))).not.toBeNull();
  });
  it("team name 2 to 50, description up to 200", () => {
    expect(teamNameError("a")).not.toBeNull();
    expect(teamNameError("ab")).toBeNull();
    expect(teamNameError("x".repeat(51))).not.toBeNull();
    expect(teamDescriptionError("x".repeat(201))).not.toBeNull();
  });
});
