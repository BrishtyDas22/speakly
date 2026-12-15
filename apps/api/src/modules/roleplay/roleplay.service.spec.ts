import { RoleplayService } from "./roleplay.service";
import type { EngineNextResult } from "./roleplay.types";

// A full answer: enough words and a reason, so the simple local rules would accept it.
const LONG_ANSWER =
  "I think it matters a lot to me because my team depends on it every day and I want to do it well for them.";

/** The service with fake collaborators: no database, no engine, no assessment model. */
function setup(opts: {
  position: number;
  nudgesUsed?: number;
  engine: Partial<EngineNextResult>;
  recentAnswers?: number;
}) {
  const nudgesUsed = opts.nudgesUsed ?? 0;
  const turn = {
    id: "turn1",
    sessionId: "s1",
    position: opts.position,
    stage: "explanation",
    questionType: "explain",
    question: "Why does this matter to you?",
    hint: "",
    listener: "friend",
    minSeconds: 25,
    nudgesUsed,
    currentPrompt: "Why does this matter to you?",
    currentHint: null,
    status: "open",
    attempts: Array.from({ length: nudgesUsed }, (_, i) => ({
      attemptNo: i + 1,
      aiQuestion: "q",
      transcript: "a",
      responseSnapshot: null,
    })),
  };
  const session = {
    id: "s1",
    userId: "u1",
    status: "active",
    totalTurns: 5,
    turnsCompleted: opts.position - 1,
    scenario: { setting: "x", ai_role: "x", user_role: "x", goal: "x", level: "B1", listener: "friend" },
    turns: [turn],
  };
  const tx = {
    $queryRaw: jest.fn(),
    roleplayTurn: { findUnique: jest.fn().mockResolvedValue(turn), update: jest.fn(), create: jest.fn() },
    roleplayAttempt: { create: jest.fn().mockResolvedValue({ id: "a1" }), update: jest.fn() },
    roleplayAssessmentJob: { create: jest.fn() },
    roleplaySession: { update: jest.fn() },
  };
  const prisma = {
    ...tx,
    roleplayAttempt: { ...tx.roleplayAttempt, count: jest.fn().mockResolvedValue(opts.recentAnswers ?? 0) },
    roleplaySession: { ...tx.roleplaySession, findFirst: jest.fn().mockResolvedValue(session), count: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const engine = {
    next: jest.fn().mockResolvedValue({
      decision: "next",
      reaction: "",
      question: { text: "Next question?", type: "short", hint: "", listener: "friend", min_seconds: null },
      stage: "explanation",
      answer_quality: "ok",
      depth: { duration_ok: true, has_reason: true },
      meta: { provider: "gemini", fallback: false },
      ...opts.engine,
    }),
  };
  const queue = { kick: jest.fn() };
  const reports = { buildIfReady: jest.fn() };
  const service = new RoleplayService(
    prisma as never,
    engine as never,
    {} as never,
    {} as never,
    queue as never,
    reports as never,
  );
  const answer = (attempt = nudgesUsed + 1) =>
    service.answer("u1", "s1", {
      position: opts.position,
      attempt,
      transcript: LONG_ANSWER,
      durationMs: 30000,
    });
  return { service, prisma, tx, engine, queue, answer };
}

const createdPosition = (tx: { roleplayTurn: { create: jest.Mock } }): number =>
  (tx.roleplayTurn.create.mock.calls[0] as [{ data: { position: number } }])[0].data.position;

describe("RoleplayService: the flow limits do not trust the LLM", () => {
  it("moves on when the LLM says 'complete' before the last question", async () => {
    const { answer, tx } = setup({ position: 1, engine: { decision: "complete", question: null } });
    const res = await answer();
    expect(res.decision).toBe("NEXT");
    expect(res.status).toBe("ACTIVE");
    expect(createdPosition(tx)).toBe(2);
  });

  it("moves on after the nudge cap even if the LLM asks for another nudge", async () => {
    const { answer, tx } = setup({ position: 3, nudgesUsed: 2, engine: { decision: "nudge" } });
    const res = await answer(3);
    expect(res.decision).toBe("NEXT");
    expect(createdPosition(tx)).toBe(4);
  });

  it("completes the session on the last question even if the LLM says 'next'", async () => {
    const { answer, tx, queue } = setup({ position: 5, engine: { decision: "next" } });
    const res = await answer();
    expect(res.decision).toBe("COMPLETE");
    expect(res.status).toBe("COMPLETED");
    expect(tx.roleplayTurn.create).not.toHaveBeenCalled();
    expect(tx.roleplayAssessmentJob.create).toHaveBeenCalledTimes(1);
    expect(queue.kick).toHaveBeenCalled();
  });
});

describe("RoleplayService: rate limits", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it("refuses answers over the per-minute limit before calling the engine", async () => {
    process.env.ANSWERS_PER_MINUTE = "30";
    const { answer, engine } = setup({ position: 1, engine: {}, recentAnswers: 30 });
    await expect(answer()).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(engine.next).not.toHaveBeenCalled();
  });

  it("refuses a new session over the daily limit", async () => {
    process.env.SESSIONS_PER_DAY = "3";
    const { service, prisma } = setup({ position: 1, engine: {} });
    prisma.roleplaySession.count.mockResolvedValue(3);
    await expect(service.start("u1", { mode: "custom", topic: "ordering coffee" })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });
});
