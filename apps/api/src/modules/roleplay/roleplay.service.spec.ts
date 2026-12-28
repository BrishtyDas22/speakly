import { EngineUnavailableError } from "./engine.client";
import { END_CONFIRM_TEXT, END_DECLINED_LEAD } from "./flow";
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
  /** What is on screen now, when it is not the question itself. */
  prompt?: string;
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
    currentPrompt: opts.prompt ?? "Why does this matter to you?",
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
    roleplaySession: {
      ...tx.roleplaySession,
      findFirst: jest.fn().mockResolvedValue(session),
      count: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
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
  const answer = (attempt = nudgesUsed + 1, transcript = LONG_ANSWER) =>
    service.answer("u1", "s1", {
      position: opts.position,
      attempt,
      transcript,
      durationMs: 30000,
    });
  return { service, prisma, tx, engine, queue, answer };
}

/** First argument of the first call of a jest mock, typed. */
const firstArg = <T>(fn: jest.Mock): T => (fn.mock.calls as [T][])[0][0];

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

  it("stops at the checkpoint after question 5 even if the LLM says 'next' (the chat stays open)", async () => {
    const { answer, tx, queue } = setup({ position: 5, engine: { decision: "next" } });
    const res = await answer();
    expect(res.decision).toBe("CHECKPOINT");
    expect(res.status).toBe("ACTIVE");
    expect(res.checkpoint?.voice).toBe(true);
    expect(tx.roleplayTurn.create).not.toHaveBeenCalled();
    expect(tx.roleplayAssessmentJob.create).toHaveBeenCalledTimes(1);
    const update = firstArg<{ data: { phase: string; status?: string } }>(tx.roleplaySession.update);
    expect(update.data.phase).toBe("checkpoint");
    expect(update.data.status).toBeUndefined();
    expect(queue.kick).toHaveBeenCalled();
  });

  it("never nudges a bonus question and keeps going", async () => {
    const { answer, tx } = setup({ position: 6, engine: { decision: "nudge" } });
    const res = await answer();
    expect(res.decision).toBe("NEXT");
    expect(createdPosition(tx)).toBe(7);
    const created = firstArg<{ data: { stage: string; questionType: string } }>(tx.roleplayTurn.create);
    expect(created.data.stage).toBe("extra");
    expect(created.data.questionType).toBe("short");
  });

  it.each(["Yes, I'm done.", "We can stop.", "And please, uh, let's stop here for now. Thank you very much."])(
    "asks before ending on %s",
    async (said) => {
      const { answer, tx, queue } = setup({ position: 3, engine: {} });
      const res = await answer(1, said);
      expect(res.status).toBe("ACTIVE");
      expect(res.question).toMatchObject({ text: END_CONFIRM_TEXT, position: 3, attempt: 1 });
      expect(tx.roleplayTurn.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { currentPrompt: END_CONFIRM_TEXT } }),
      );
      expect(tx.roleplayAttempt.create).not.toHaveBeenCalled();
      expect(queue.kick).not.toHaveBeenCalled();
    },
  );

  it.each([3, 7])("ends the chat at question %i on a clear yes, without scoring it", async (position) => {
    const { answer, tx, queue } = setup({ position, engine: {}, prompt: END_CONFIRM_TEXT });
    const res = await answer(1, "Yes, please.");
    expect(res.status).toBe("COMPLETED");
    expect(res.decision).toBe("COMPLETE");
    expect(tx.roleplayAssessmentJob.create).not.toHaveBeenCalled();
    expect(queue.kick).toHaveBeenCalled();
  });

  it("asks the question again after a no", async () => {
    const { answer, engine, tx } = setup({ position: 3, engine: {}, prompt: END_CONFIRM_TEXT });
    const res = await answer(1, "No.");
    expect(res.question?.text).toBe(`${END_DECLINED_LEAD} Why does this matter to you?`);
    expect(engine.next).not.toHaveBeenCalled();
    expect(tx.roleplayAttempt.create).not.toHaveBeenCalled();
  });

  it("takes anything else said to the confirmation as the answer", async () => {
    const { answer, tx } = setup({ position: 3, engine: {}, prompt: END_CONFIRM_TEXT });
    expect((await answer(1, LONG_ANSWER)).decision).toBe("NEXT");
    expect(tx.roleplayAssessmentJob.create).toHaveBeenCalled();
  });

  it("does not ask twice about the same words after a no", async () => {
    const prompt = `${END_DECLINED_LEAD} Have you finished the task?`;
    const { answer, tx } = setup({ position: 3, engine: {}, prompt });
    expect((await answer(1, "Yes, I'm done.")).decision).toBe("NEXT");
    expect(tx.roleplayAssessmentJob.create).toHaveBeenCalled();
  });

  it("drops a chat ended before anything was answered, as there is nothing to report", async () => {
    const { answer, tx, queue } = setup({ position: 1, engine: {}, prompt: END_CONFIRM_TEXT });
    expect((await answer(1, "Yes.")).status).toBe("COMPLETED");
    expect(tx.roleplaySession.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "abandoned" } }));
    expect(queue.kick).not.toHaveBeenCalled();
  });

  it("treats a long main answer that mentions stopping as an answer", async () => {
    const { answer, tx } = setup({ position: 3, engine: {} });
    const res = await answer(1, `${LONG_ANSWER} ${LONG_ANSWER} We can stop.`);
    expect(res.status).toBe("ACTIVE");
    expect(tx.roleplayAssessmentJob.create).toHaveBeenCalled();
  });

  it("ends the chat when the bonus-question cap is reached", async () => {
    process.env.MAX_EXTRA_TURNS = "2";
    const { answer, tx } = setup({ position: 7, engine: { decision: "next" } });
    const res = await answer();
    delete process.env.MAX_EXTRA_TURNS;
    expect(res.decision).toBe("COMPLETE");
    expect(res.status).toBe("COMPLETED");
    expect(tx.roleplayTurn.create).not.toHaveBeenCalled();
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

/** A session waiting at the checkpoint (5 questions answered). */
function setupCheckpoint(opts: { phase?: string; checkpointTries?: number; engineDown?: boolean } = {}) {
  const last = {
    id: "t5",
    position: 5,
    question: "What did you enjoy most?",
    hint: "",
    listener: "friend",
    questionType: "short",
    minSeconds: null,
    status: "done",
    attempts: [{ attemptNo: 1, aiQuestion: "What did you enjoy most?", transcript: LONG_ANSWER, durationS: 30 }],
  };
  const session = {
    id: "s1",
    userId: "u1",
    status: "active",
    phase: opts.phase ?? "checkpoint",
    checkpointTries: opts.checkpointTries ?? 0,
    coreCompletedAt: new Date(),
    totalTurns: 5,
    turnsCompleted: 5,
    scenario: { setting: "x", ai_role: "x", user_role: "x", goal: "x", level: "B1", listener: "friend" },
    turns: [last],
  };
  const tx = {
    $queryRaw: jest.fn(),
    roleplaySession: {
      findUnique: jest.fn().mockResolvedValue({ status: "active", phase: session.phase }),
      update: jest.fn(),
    },
    roleplayTurn: { create: jest.fn() },
  };
  const prisma = {
    roleplaySession: {
      findFirst: jest.fn().mockResolvedValue(session),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const engine = {
    next: opts.engineDown
      ? jest.fn().mockRejectedValue(new EngineUnavailableError("down"))
      : jest.fn().mockResolvedValue({
          decision: "next",
          reaction: "Nice.",
          question: {
            text: "What would you change?",
            type: "short",
            hint: "a change",
            listener: "friend",
            min_seconds: null,
          },
          stage: "extra",
          answer_quality: "ok",
          depth: { duration_ok: true, has_reason: true },
          meta: { provider: "gemini", fallback: false },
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
  return { service, prisma, tx, engine, reports };
}

describe("RoleplayService: checkpoint after the 5 required questions", () => {
  it("'end' by button finishes the session and builds the report", async () => {
    const { service, prisma, reports } = setupCheckpoint();
    const res = await service.checkpoint("u1", "s1", { choice: "end" });
    expect(res.decision).toBe("END");
    expect(res.status).toBe("COMPLETED");
    expect(prisma.roleplaySession.updateMany).toHaveBeenCalled();
    expect(reports.buildIfReady).toHaveBeenCalledWith("s1");
  });

  it("'continue' said by voice opens bonus question 6 (stage extra, no depth rule)", async () => {
    const { service, tx } = setupCheckpoint();
    const res = await service.checkpoint("u1", "s1", { transcript: "yes let's continue" });
    expect(res.decision).toBe("CONTINUE");
    expect(res.question).toMatchObject({ position: 6, attempt: 1, text: "What would you change?", type: "short" });
    const created = firstArg<{ data: { stage: string; minSeconds: number | null } }>(tx.roleplayTurn.create);
    expect(created.data.stage).toBe("extra");
    expect(created.data.minSeconds).toBeNull();
    const upd = firstArg<{ data: { phase: string } }>(tx.roleplaySession.update);
    expect(upd.data.phase).toBe("extended");
  });

  it("still continues with a static question when the engine is down", async () => {
    const { service } = setupCheckpoint({ engineDown: true });
    const res = await service.checkpoint("u1", "s1", { choice: "continue" });
    expect(res.decision).toBe("CONTINUE");
    expect(res.question?.text).toBeTruthy();
  });

  it("asks again when the voice answer is unclear, then leaves only the buttons", async () => {
    const first = setupCheckpoint();
    const r1 = await first.service.checkpoint("u1", "s1", { transcript: "hmm I am not sure" });
    expect(r1.decision).toBe("UNCLEAR");
    expect(r1.checkpoint?.voice).toBe(true);
    const second = setupCheckpoint({ checkpointTries: 1 });
    const r2 = await second.service.checkpoint("u1", "s1", { transcript: "banana" });
    expect(r2.decision).toBe("UNCLEAR");
    expect(r2.checkpoint?.voice).toBe(false);
    expect(second.engine.next).not.toHaveBeenCalled();
  });

  it("refuses a choice when the chat is not at the checkpoint", async () => {
    const { service } = setupCheckpoint({ phase: "core" });
    await expect(service.checkpoint("u1", "s1", { choice: "end" })).rejects.toMatchObject({ code: "WRONG_PHASE" });
  });

  it("'finish' ends a chat whose required questions are done", async () => {
    const { service, reports } = setupCheckpoint({ phase: "extended" });
    await expect(service.finish("u1", "s1")).resolves.toEqual({ status: "COMPLETED" });
    expect(reports.buildIfReady).toHaveBeenCalled();
  });
});
