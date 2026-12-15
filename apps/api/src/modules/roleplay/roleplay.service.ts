import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { AssessmentQueue } from "./assessment/assessment.queue";
import { AudioService, type UploadedAudio } from "./audio.service";
import { EngineClient, EngineUnavailableError } from "./engine.client";
import { localDecision, stageFor, typeFor } from "./flow";
import { PrismaService } from "./prisma.service";
import { ReportService } from "./report.service";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayException } from "./roleplay.errors";
import type {
  AnswerResponse,
  EngineNextResult,
  EngineQuestion,
  EngineScenario,
  EngineStartResult,
  QuestionView,
} from "./roleplay.types";
import { TopicService } from "./topic.service";

const FIRST_QUESTION_FALLBACK = "To start, can you tell me a little about this situation?";
const HISTORY_LIMIT = 12;

export interface StartBody {
  mode: "surprise" | "custom";
  topic?: string;
}

export interface AnswerBody {
  position: number;
  attempt: number;
  transcript: string;
  durationMs: number;
}

type SessionFull = Prisma.RoleplaySessionGetPayload<{
  include: { turns: { include: { attempts: true }; orderBy: { position: "asc" } } };
}>;

@Injectable()
export class RoleplayService {
  private readonly log = new Logger("RoleplayService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: EngineClient,
    private readonly topics: TopicService,
    private readonly audio: AudioService,
    private readonly queue: AssessmentQueue,
    private readonly reports: ReportService,
  ) {}

  // ───────────────────────────── start ─────────────────────────────

  async start(userId: string, body: StartBody) {
    const cfg = roleplayConfig();
    if (body.mode !== "surprise" && body.mode !== "custom") {
      throw new RoleplayException("INVALID_REQUEST", "mode must be 'surprise' or 'custom'.", HttpStatus.BAD_REQUEST);
    }
    const customTopic = (body.topic ?? "").trim();
    if (body.mode === "custom" && (customTopic.length < 3 || customTopic.length > 200)) {
      throw new RoleplayException("INVALID_REQUEST", "Topic must be 3 to 200 characters.", HttpStatus.BAD_REQUEST);
    }

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const today = await this.prisma.roleplaySession.count({ where: { userId, createdAt: { gte: since } } });
    if (today >= cfg.sessionsPerDay) {
      throw new RoleplayException(
        "RATE_LIMITED",
        "Daily session limit reached. Please come back tomorrow.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const picked = body.mode === "surprise" ? await this.topics.pickFor(userId) : null;
    let result: EngineStartResult;
    try {
      result = await this.engine.start({
        mode: body.mode,
        topic: body.mode === "custom" ? customTopic : undefined,
        level: "B1",
        total_turns: cfg.totalTurns,
        seed: picked && {
          id: picked.seed.id,
          title: picked.seed.title,
          ai_role: picked.seed.aiRole,
          user_role: picked.seed.userRole,
          listener: picked.seed.listener,
          situation: picked.seed.situation,
          difficulty: picked.seed.difficulty,
          category: picked.seed.category,
        },
      });
    } catch (e) {
      if (!(e instanceof EngineUnavailableError) || !picked) {
        throw new RoleplayException(
          "ENGINE_UNAVAILABLE",
          "The conversation service is not available. Please try again.",
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }
      // Surprise Me still works without the engine: a static scenario from the topic and a fixed first question.
      const s = picked.seed;
      const listener = s.listener;
      result = {
        status: "accepted",
        topic_id: s.id,
        topic_title: s.title,
        scenario: {
          setting: s.situation,
          ai_role: s.aiRole,
          user_role: s.userRole,
          goal: s.title,
          level: s.difficulty,
          listener,
        },
        first_question: { text: FIRST_QUESTION_FALLBACK, type: "short", hint: "", listener, min_seconds: null },
        meta: { provider: "static", fallback: true },
      };
    }

    if (result.status === "needs_clarification") {
      return { status: "NEEDS_CLARIFICATION" as const, message: result.message, suggestions: result.suggestions };
    }
    if (result.status === "rejected") {
      return { status: "REJECTED" as const, reasonCode: result.reason_code, message: result.message };
    }

    const q = result.first_question;
    const listener = q.listener ?? result.scenario.listener;
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.roleplaySession.updateMany({ where: { userId, status: "active" }, data: { status: "abandoned" } });
      const session = await tx.roleplaySession.create({
        data: {
          userId,
          mode: body.mode,
          topicId: picked?.seed.id ?? null,
          customTopic: body.mode === "custom" ? customTopic : null,
          topicTitle: result.topic_title,
          scenario: result.scenario as unknown as Prisma.InputJsonValue,
          totalTurns: cfg.totalTurns,
          turns: {
            create: {
              position: 1,
              stage: "warm_up",
              questionType: "short",
              question: q.text,
              hint: q.hint || null,
              listener,
              minSeconds: null,
              currentPrompt: q.text,
              currentHint: q.hint || null,
            },
          },
        },
        include: { turns: { include: { attempts: true }, orderBy: { position: "asc" } } },
      });
      if (picked) {
        await tx.roleplayTopicHistory.create({ data: { userId, topicId: picked.seed.id, cycle: picked.cycle } });
      }
      return session;
    });
    this.log.log(
      `session ${created.id} started (${body.mode}${picked ? `, topic ${picked.seed.id}, cycle ${picked.cycle}` : ""})`,
    );
    return { status: "ACCEPTED" as const, session: this.view(created) };
  }

  // ───────────────────────────── read ─────────────────────────────

  async list(userId: string) {
    const rows = await this.prisma.roleplaySession.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return rows.map((s) => ({
      id: s.id,
      mode: s.mode,
      topicTitle: s.topicTitle,
      status: s.status,
      turnsCompleted: s.turnsCompleted,
      totalTurns: s.totalTurns,
      overall: (s.report as { overall?: number | null } | null)?.overall ?? null,
      createdAt: s.createdAt,
    }));
  }

  async get(userId: string, id: string) {
    return this.view(await this.load(userId, id));
  }

  async result(userId: string, id: string) {
    const session = await this.load(userId, id);
    const jobs = await this.prisma.roleplayAssessmentJob.findMany({
      where: { turn: { sessionId: id } },
      select: { status: true },
    });
    const finished = jobs.filter((j) => ["done", "failed", "not_assessed"].includes(j.status)).length;
    const progress = { finished, total: jobs.length };
    if (!session.report) {
      return {
        status: session.status === "active" ? ("NOT_FINISHED" as const) : ("PENDING" as const),
        sessionStatus: session.status,
        progress,
      };
    }
    return {
      status: session.status === "report_partial" ? ("PARTIAL" as const) : ("READY" as const),
      sessionStatus: session.status,
      progress,
      report: session.report,
    };
  }

  async abandon(userId: string, id: string) {
    const session = await this.load(userId, id);
    if (session.status === "active") {
      await this.prisma.roleplaySession.update({ where: { id }, data: { status: "abandoned" } });
      await this.reports.buildIfReady(id);
    }
    return { status: "ABANDONED" as const };
  }

  async audioFor(userId: string, attemptId: string): Promise<{ path: string; contentType: string }> {
    const attempt = await this.prisma.roleplayAttempt.findUnique({
      where: { id: attemptId },
      include: { turn: { include: { session: { select: { userId: true } } } } },
    });
    if (!attempt || attempt.turn.session.userId !== userId || !attempt.audioKey) {
      throw new RoleplayException("NOT_FOUND", "Audio not found.", HttpStatus.NOT_FOUND);
    }
    return { path: this.audio.absolute(attempt.audioKey), contentType: this.audio.contentTypeOf(attempt.audioKey) };
  }

  // ───────────────────────────── answer ─────────────────────────────

  async answer(userId: string, sessionId: string, body: AnswerBody, file?: UploadedAudio): Promise<AnswerResponse> {
    const cfg = roleplayConfig();
    const minuteAgo = new Date(Date.now() - 60_000);
    const recent = await this.prisma.roleplayAttempt.count({
      where: { createdAt: { gte: minuteAgo }, turn: { session: { userId } } },
    });
    if (recent >= cfg.answersPerMinute) {
      throw new RoleplayException("RATE_LIMITED", "Too many answers. Please slow down.", HttpStatus.TOO_MANY_REQUESTS);
    }

    const session = await this.load(userId, sessionId);

    // Sending the same attempt again returns the same response (for example after a network retry).
    const sameTurn = session.turns.find((t) => t.position === body.position);
    const repeated = sameTurn?.attempts.find((a) => a.attemptNo === body.attempt);
    if (repeated?.responseSnapshot) return repeated.responseSnapshot as unknown as AnswerResponse;

    if (session.status !== "active") {
      throw new RoleplayException("SESSION_NOT_ACTIVE", "This session is already finished.", HttpStatus.CONFLICT);
    }
    const turn = session.turns.find((t) => t.status === "open");
    if (!turn || turn.position !== body.position) {
      throw new RoleplayException("WRONG_POSITION", "That is not the current question.", HttpStatus.CONFLICT);
    }
    const attemptNo = turn.nudgesUsed + 1;
    if (body.attempt !== attemptNo) {
      throw new RoleplayException("WRONG_ATTEMPT", `Expected attempt ${attemptNo}.`, HttpStatus.CONFLICT);
    }

    const transcript = body.transcript.trim();
    const audioKey = file ? await this.audio.save(sessionId, turn.position, attemptNo, file) : null;
    const measured = audioKey ? await this.audio.measureSeconds(audioKey) : null;
    const clientS = Math.max(0, body.durationMs / 1000);
    const durationS = Math.min(measured ?? clientS, cfg.audioMaxSeconds * 2);

    const isLast = turn.position >= session.totalTurns;
    const forceAdvance = turn.nudgesUsed >= cfg.maxNudges;
    const scenario = session.scenario as unknown as EngineScenario;
    const history = session.turns
      .flatMap((t) => t.attempts.sort((a, b) => a.attemptNo - b.attemptNo))
      .flatMap((a) => [
        { role: "ai" as const, text: a.aiQuestion },
        { role: "user" as const, text: a.transcript ?? "" },
      ])
      .slice(-HISTORY_LIMIT);

    // The engine decides; if it is down, simple rules decide, so the session never gets stuck.
    let fallback = false;
    let provider = "engine";
    let engineResult: EngineNextResult | null = null;
    try {
      engineResult = await this.engine.next({
        scenario,
        turn_index: turn.position,
        total_turns: session.totalTurns,
        is_last_turn: isLast,
        current_question: {
          text: turn.question,
          type: turn.questionType,
          hint: turn.hint ?? "",
          min_seconds: turn.minSeconds,
        },
        answer: { transcript, duration_s: durationS },
        nudges_used_this_question: turn.nudgesUsed,
        max_nudges: cfg.maxNudges,
        force_advance: forceAdvance,
        history,
      });
      fallback = engineResult.meta.fallback;
      provider = engineResult.meta.provider;
    } catch (e) {
      if (!(e instanceof EngineUnavailableError)) throw e;
    }

    const local = localDecision({
      type: turn.questionType,
      durationS,
      minSeconds: turn.minSeconds,
      minWords: cfg.minExplainWords,
      transcript,
      nudgesUsed: turn.nudgesUsed,
      maxNudges: cfg.maxNudges,
      isLastTurn: isLast,
      nextPosition: turn.position + 1,
      totalTurns: session.totalTurns,
      warmUpTurns: cfg.warmUpTurns,
    });

    let decision: "nudge" | "next" | "complete";
    let reaction = "";
    let question: EngineQuestion | null = null;
    let quality = local.quality;
    let durationOk = local.durationOk;
    let hasReason = local.hasReason;

    if (engineResult) {
      decision = engineResult.decision;
      reaction = engineResult.reaction;
      question = engineResult.question;
      quality = engineResult.answer_quality;
      durationOk = engineResult.depth.duration_ok;
      hasReason = engineResult.depth.has_reason;
      // The flow is ours, not the LLM's: never trust it past these limits.
      if (decision === "nudge" && forceAdvance) decision = isLast ? "complete" : "next";
      if (decision === "complete" && !isLast) decision = "next";
      if (decision === "next" && isLast) decision = "complete";
      if (decision !== "complete" && !question?.text) {
        decision = local.decision === "complete" ? "complete" : local.decision;
        question = {
          text: local.text,
          type: "short",
          hint: "",
          listener: turn.listener ?? scenario.listener,
          min_seconds: null,
        };
      }
    } else {
      fallback = true;
      provider = "static";
      decision = local.decision;
      question = local.text
        ? { text: local.text, type: "short", hint: "", listener: turn.listener ?? scenario.listener, min_seconds: null }
        : null;
    }

    const response = await this.prisma.$transaction(async (tx) => {
      // Lock the session so two requests for the same session cannot both advance it.
      await tx.$queryRaw`SELECT id FROM "RoleplaySession" WHERE id = ${sessionId} FOR UPDATE`;
      const fresh = await tx.roleplayTurn.findUnique({ where: { id: turn.id } });
      if (!fresh || fresh.status !== "open" || fresh.nudgesUsed !== turn.nudgesUsed) {
        throw new RoleplayException("CONFLICT", "This answer was already handled.", HttpStatus.CONFLICT);
      }

      const attempt = await tx.roleplayAttempt.create({
        data: {
          turnId: turn.id,
          attemptNo,
          aiQuestion: turn.currentPrompt,
          hint: turn.currentHint ?? turn.hint,
          listener: turn.listener,
          transcript,
          audioKey,
          durationS,
          clientDurationMs: Math.round(body.durationMs),
          answerQuality: quality,
          hasReason,
          decision,
          fallback,
        },
      });

      const debug = { quality, durationOk, hasReason, provider, fallback, durationS: Math.round(durationS * 10) / 10 };
      let out: AnswerResponse;

      if (decision === "nudge") {
        const text = question?.text ?? local.text;
        await tx.roleplayTurn.update({
          where: { id: turn.id },
          data: { nudgesUsed: { increment: 1 }, currentPrompt: text, currentHint: question?.hint || turn.currentHint },
        });
        out = {
          status: "ACTIVE",
          decision: "NUDGE",
          turnsCompleted: session.turnsCompleted,
          nudgesLeft: Math.max(0, cfg.maxNudges - (turn.nudgesUsed + 1)),
          reaction,
          question: this.questionView(turn.position, attemptNo + 1, text, turn.questionType, turn.minSeconds),
          debug,
        };
      } else {
        // The turn is finished: queue its answer for assessment.
        await tx.roleplayTurn.update({ where: { id: turn.id }, data: { status: "done", finalAttemptId: attempt.id } });
        await tx.roleplayAssessmentJob.create({ data: { turnId: turn.id, attemptId: attempt.id } });
        const turnsCompleted = session.turnsCompleted + 1;

        if (decision === "complete") {
          await tx.roleplaySession.update({
            where: { id: sessionId },
            data: { turnsCompleted, status: "assessing", completedAt: new Date() },
          });
          out = { status: "COMPLETED", decision: "COMPLETE", turnsCompleted, reaction, debug };
        } else {
          const position = turn.position + 1;
          const stage = stageFor(position, session.totalTurns, cfg.warmUpTurns);
          const type = typeFor(stage); // the type is decided by position in code, not by the LLM
          const text = question?.text ?? local.text;
          const minSeconds = type === "explain" ? (question?.min_seconds ?? cfg.minExplainSeconds) : null;
          const listener = question?.listener ?? turn.listener ?? scenario.listener;
          await tx.roleplayTurn.create({
            data: {
              sessionId,
              position,
              stage,
              questionType: type,
              question: text,
              hint: question?.hint || null,
              listener,
              minSeconds,
              currentPrompt: text,
              currentHint: question?.hint || null,
            },
          });
          await tx.roleplaySession.update({ where: { id: sessionId }, data: { turnsCompleted } });
          out = {
            status: "ACTIVE",
            decision: "NEXT",
            turnsCompleted,
            reaction,
            question: this.questionView(position, 1, text, type, minSeconds),
            debug,
          };
        }
      }

      await tx.roleplayAttempt.update({
        where: { id: attempt.id },
        data: { responseSnapshot: out as unknown as Prisma.InputJsonValue },
      });
      return out;
    });

    // ids and decisions only; never the learner's words
    this.log.log(
      `session ${sessionId} q${turn.position} a${attemptNo}: ${response.decision} (${provider}${fallback ? ", fallback" : ""})`,
    );
    if (response.decision !== "NUDGE") {
      this.queue.kick();
      if (response.status === "COMPLETED") await this.reports.buildIfReady(sessionId);
    }
    return response;
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private async load(userId: string, id: string): Promise<SessionFull> {
    const session = await this.prisma.roleplaySession.findFirst({
      where: { id, userId },
      include: { turns: { include: { attempts: true }, orderBy: { position: "asc" } } },
    });
    if (!session) throw new RoleplayException("NOT_FOUND", "Session not found.", HttpStatus.NOT_FOUND);
    return session;
  }

  private questionView(
    position: number,
    attempt: number,
    text: string,
    type: QuestionView["type"],
    minSeconds: number | null,
  ): QuestionView {
    return { position, attempt, text, type, minSeconds };
  }

  /** What the frontend gets for a session: the chat so far and the question to answer now. */
  private view(session: SessionFull) {
    const messages: { role: "ai" | "user"; text: string; attemptId?: string; hasAudio?: boolean }[] = [];
    for (const turn of session.turns) {
      for (const a of [...turn.attempts].sort((x, y) => x.attemptNo - y.attemptNo)) {
        messages.push({ role: "ai", text: a.aiQuestion });
        messages.push({ role: "user", text: a.transcript ?? "", attemptId: a.id, hasAudio: Boolean(a.audioKey) });
      }
    }
    const open = session.turns.find((t) => t.status === "open");
    let question: QuestionView | undefined;
    if (open && session.status === "active") {
      question = this.questionView(
        open.position,
        open.nudgesUsed + 1,
        open.currentPrompt,
        open.questionType,
        open.minSeconds,
      );
      messages.push({ role: "ai", text: open.currentPrompt });
    }
    return {
      id: session.id,
      mode: session.mode,
      topicTitle: session.topicTitle,
      scenario: session.scenario,
      status: session.status,
      turnsCompleted: session.turnsCompleted,
      totalTurns: session.totalTurns,
      question,
      messages,
    };
  }
}
