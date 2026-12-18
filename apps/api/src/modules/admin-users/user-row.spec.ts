import { toUserRow } from "./user-row";

const user = (reports: Parameters<typeof toUserRow>[0]["reports"]) => ({
  id: "u1",
  name: "Maria",
  email: "maria@seed.test",
  emailVerified: false,
  image: null,
  role: "user" as const,
  status: "active" as const,
  source: "self_signup" as const,
  invitedAt: null,
  inviteTokenHash: "secret-hash",
  joinedAt: null,
  avatarColor: "#087c91",
  teamId: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  team: null,
  reports,
});

it("works out level, improvement, activities and XP", () => {
  const row = toUserRow(
    user([
      { createdAt: new Date("2026-01-01"), xp: 10, ielts: 5, level: "B1" },
      { createdAt: new Date("2026-02-01"), xp: 20, ielts: 6.5, level: "B2" },
    ]),
  );
  expect(row).toMatchObject({
    level: { cefr: "B2", ielts: 6.5 },
    improvement: 1.5,
    activities: 2,
    xp: 30,
    lastActive: "2026-02-01T00:00:00.000Z",
  });
});

it("a user with no reports", () => {
  expect(toUserRow(user([]))).toMatchObject({ level: null, improvement: null, activities: 0, xp: 0, lastActive: null });
});

it("derives a missing level from the IELTS band, and does not send the invite token hash", () => {
  const row = toUserRow(user([{ createdAt: new Date("2026-01-01"), xp: 0, ielts: 7, level: null }]));
  expect(row.level).toEqual({ cefr: "C1", ielts: 7 });
  expect(row).not.toHaveProperty("inviteTokenHash");
});

describe("status", () => {
  const now = new Date("2026-02-01");
  const row = (over: object) => toUserRow({ ...user([]), ...over }, now);

  it("keeps active and deactivated", () => {
    expect(row({ status: "deactivated" }).status).toBe("deactivated");
    expect(row({}).status).toBe("active");
  });

  it("shows an invitation as invited, then expired after 7 days", () => {
    expect(row({ status: "invited", invitedAt: new Date("2026-01-30") }).status).toBe("invited");
    expect(row({ status: "invited", invitedAt: new Date("2026-01-20") }).status).toBe("expired");
  });

  it("shows no name for an invited person", () => {
    expect(row({ status: "invited", invitedAt: now, name: "" }).name).toBeNull();
  });
});
