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
  roleplaySessions: [] as { createdAt: Date; report: unknown }[],
  firstAssessment: null as { result: unknown; completedAt: Date | null } | null,
});

it("works out level, activities and XP", () => {
  const row = toUserRow(
    user([
      { createdAt: new Date("2026-01-01"), xp: 10, ielts: 5, level: "B1" },
      { createdAt: new Date("2026-02-01"), xp: 20, ielts: 6.5, level: "B2" },
    ]),
  );
  expect(row).toMatchObject({
    previousLevel: null,
    level: "B2",
    joinedAt: "2026-01-01T00:00:00.000Z",
    activities: 2,
    xp: 30,
    lastActive: "2026-02-01T00:00:00.000Z",
  });
});

it("a user with no reports", () => {
  expect(toUserRow(user([]))).toMatchObject({
    previousLevel: null,
    level: null,
    activities: 0,
    xp: 0,
    lastActive: null,
  });
});

it("derives a missing level from the IELTS band, and does not send the invite token hash", () => {
  const row = toUserRow(user([{ createdAt: new Date("2026-01-01"), xp: 0, ielts: 7, level: null }]));
  expect(row.level).toBe("C1");
  expect(row).not.toHaveProperty("inviteTokenHash");
});

it("takes the previous level from the first assessment, and the current one from the latest feedback", () => {
  const assessed = { result: { summary: { score: 35 } }, completedAt: new Date("2026-01-01") };
  expect(toUserRow({ ...user([]), firstAssessment: assessed })).toMatchObject({ previousLevel: "A2", level: "A2" });

  const later = toUserRow({
    ...user([{ createdAt: new Date("2026-02-01"), xp: 0, ielts: null, level: "B1" }]),
    firstAssessment: assessed,
    roleplaySessions: [{ createdAt: new Date("2026-03-01"), report: { overall: 80 } }],
  });
  expect(later).toMatchObject({ previousLevel: "A2", level: "C1" });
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
