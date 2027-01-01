import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import type { Prisma, RoleplayTopicSeed } from "../../generated/prisma/client";
import { AssessmentQueue } from "./assessment/assessment.queue";
import { AudioService, type UploadedAudio } from "./audio.service";
import { EngineClient, EngineUnavailableError } from "./engine.client";
import {
  asksToEnd,
  CHECKPOINT_RETRY_TEXT,
  CHECKPOINT_TEXT,
  classifyCheckpoint,
  END_CONFIRM_TEXT,
  END_DECLINED_LEAD,
  isEndNo,
  isEndYes,
  namesTheChat,
  CONTINUE_LEAD,
  localDecision,
  staticExtra,
  stageFor,
  typeFor,
  type CheckpointChoice,
  MAX_END_REQUEST_WORDS,
  wordCount,
} from "./flow";
import { PrismaService } from "./prisma.service";
import { ReportService } from "./report.service";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayException } from "./roleplay.errors";
import type {
  AnswerResponse,
  CheckpointResponse,
  EngineNextResult,
  EngineQuestion,
  EngineScenario,
  EngineStartResult,
  QuestionView,
} from "./roleplay.types";
import { TopicService } from "./topic.service";

const FIRST_QUESTION_FALLBACK = "To start, can you tell me a little about this situation?";
// Long enough to hold every question of a long chat, so the engine never repeats a bonus question.
const HISTORY_LIMIT = 40;
const CHECKPOINT_VOICE_TRIES = 2;
const GOODBYE = "Thank you for practising with me! Let me put your feedback together.";

export interface StartBody {
  mode: "surprise" | "custom";
  topic?: string;
  /** Surprise Me: the offer (POST /roleplay/topic-offers) and the topic the learner chose from it. */
  offerId?: string;
  topicId?: string;
}

export interface CheckpointBody {
  /** Set by the buttons. */
  choice?: string;
  /** Set by voice: what the learner said. */
  transcript?: string;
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

    const fromOffer = body.mode === "surprise" && (body.offerId || body.topicId);
    let picked: { seed: RoleplayTopicSeed; cycle: number } | null = null;
    if (fromOffer) {
      picked = this.topics.offerChoice(userId, String(body.offerId ?? ""), String(body.topicId ?? ""));
      if (!picked) {
        throw new RoleplayException(
          "INVALID_REQUEST",
          "This topic choice has expired. Please pick a topic again.",
          HttpStatus.BAD_REQUEST,
        );
      }
    } else if (body.mode === "surprise") {
      picked = await this.topics.pickFor(userId);
    }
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

    // A chat whose 5 required questions are done counts as finished, not abandoned: close it with its report.
    const unfinished = await this.prisma.roleplaySession.findMany({
      where: { userId, status: "active", coreCompletedAt: { not: null } },
      select: { id: true },
    });
    for (const old of unfinished) await this.finishSession(old.id);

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
    if (fromOffer && body.offerId) this.topics.closeOffer(body.offerId);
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

  /** Asks the model again for report text it could not write earlier. The page does not wait for it. */
  async refresh(userId: string, id: string) {
    await this.load(userId, id);
    void this.reports.refill(id).catch(() => this.log.warn("could not fill in the missing report text"));
    return { status: "OK" as const };
  }

  async abandon(userId: string, id: string) {
    const session = await this.load(userId, id);
    if (session.status === "active") {
      if (session.coreCompletedAt) {
        await this.finishSession(id); // the required questions are done: this is a normal end
        return { status: "COMPLETED" as const };
      }
      await this.prisma.roleplaySession.update({ where: { id }, data: { status: "abandoned" } });
      await this.reports.buildIfReady(id);
    }
    return { status: "ABANDONED" as const };
  }

  /** The learner ends the chat after the 5 required questions (at the checkpoint or during bonus questions). */
  async finish(userId: string, id: string) {
    const session = await this.load(userId, id);
    if (session.status === "active") {
      if (!session.coreCompletedAt) {
        throw new RoleplayException(
          "CORE_NOT_FINISHED",
          "Answer the main questions first, or abandon this chat.",
          HttpStatus.CONFLICT,
        );
      }
      await this.finishSession(id);
    }
    return { status: "COMPLETED" as const };
  }

  /** Moves an active session to "assessing" and builds the report when every answer is already scored. */
  private async finishSession(id: string): Promise<void> {
    const { count } = await this.prisma.roleplaySession.updateMany({
      where: { id, status: "active" },
      data: { status: "assessing", completedAt: new Date() },
    });
    if (count > 0) {
      this.queue.kick();
      await this.reports.buildIfReady(id);
    }
  }

  // ───────────────────────────── checkpoint ─────────────────────────────

  /**
   * After the 5 required questions the learner chooses: continue (bonus questions) or end.
   * The choice comes from the buttons (`choice`) or from what the learner said (`transcript`).
   */
  async checkpoint(userId: string, id: string, body: CheckpointBody): Promise<CheckpointResponse> {
    const cfg = roleplayConfig();
    const session = await this.load(userId, id);
    const base = { totalTurns: session.totalTurns, turnsCompleted: session.turnsCompleted };

    if (session.status !== "active") {
      if (session.coreCompletedAt) return { ...base, status: "COMPLETED", decision: "END", reaction: "" };
      throw new RoleplayException("SESSION_NOT_ACTIVE", "This session is already finished.", HttpStatus.CONFLICT);
    }
    const explicit = body.choice === "continue" || body.choice === "end" ? body.choice : null;
    if (session.phase === "extended") {
      // The same "continue" sent twice (a network retry) gets the bonus question that is already open.
      const open = session.turns.find((t) => t.status === "open");
      if (explicit === "continue" && open) {
        return {
          ...base,
          status: "ACTIVE",
          decision: "CONTINUE",
          reaction: "",
          question: this.questionView(open.position, open.nudgesUsed + 1, open.currentPrompt, open.questionType, null),
        };
      }
    }
    if (session.phase !== "checkpoint") {
      throw new RoleplayException("WRONG_PHASE", "This chat is not waiting for that choice.", HttpStatus.CONFLICT);
    }

    const choice: CheckpointChoice = explicit ?? classifyCheckpoint(body.transcript ?? "");

    if (choice === "unclear") {
      const tries = session.checkpointTries + 1;
      await this.prisma.roleplaySession.update({ where: { id }, data: { checkpointTries: tries } });
      return {
        ...base,
        status: "ACTIVE",
        decision: "UNCLEAR",
        reaction: "",
        checkpoint: { text: CHECKPOINT_RETRY_TEXT, voice: tries < CHECKPOINT_VOICE_TRIES },
      };
    }

    if (choice === "end") {
      await this.finishSession(id);
      return { ...base, status: "COMPLETED", decision: "END", reaction: GOODBYE };
    }

    // continue: the engine writes the first bonus question from the learner's last answer
    const last = session.turns[session.turns.length - 1];
    const lastAttempt = last?.attempts.sort((a, b) => b.attemptNo - a.attemptNo)[0];
    const scenario = session.scenario as unknown as EngineScenario;
    let text = "";
    let hint: string | null = null;
    try {
      const r = await this.engine.next({
        scenario,
        session_id: session.id,
        turn_index: session.totalTurns,
        total_turns: session.totalTurns,
        is_last_turn: false,
        current_question: {
          text: last.question,
          type: last.questionType,
          hint: last.hint ?? "",
          min_seconds: last.minSeconds,
        },
        answer: { transcript: lastAttempt?.transcript ?? "", duration_s: lastAttempt?.durationS ?? 0 },
        nudges_used_this_question: cfg.maxNudges,
        max_nudges: cfg.maxNudges,
        force_advance: true,
        history: this.historyOf(session),
      });
      if (r.decision === "next" && r.question?.text) {
        text = r.question.text;
        hint = r.question.hint || null;
      }
    } catch (e) {
      if (!(e instanceof EngineUnavailableError)) throw e;
    }
    if (!text) text = staticExtra(session.totalTurns + 1);

    const position = session.totalTurns + 1;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "RoleplaySession" WHERE id = ${id} FOR UPDATE`;
      const fresh = await tx.roleplaySession.findUnique({ where: { id }, select: { phase: true, status: true } });
      if (!fresh || fresh.status !== "active" || fresh.phase !== "checkpoint") {
        throw new RoleplayException("CONFLICT", "That choice was already handled.", HttpStatus.CONFLICT);
      }
      await tx.roleplayTurn.create({
        data: {
          sessionId: id,
          position,
          stage: "extra",
          questionType: "short",
          question: text,
          hint,
          listener: last.listener ?? scenario.listener,
          minSeconds: null,
          currentPrompt: text,
          currentHint: hint,
        },
      });
      await tx.roleplaySession.update({ where: { id }, data: { phase: "extended", checkpointTries: 0 } });
    });
    this.log.log(`session ${id} continues with bonus questions`);
    return {
      ...base,
      status: "ACTIVE",
      decision: "CONTINUE",
      reaction: CONTINUE_LEAD,
      question: this.questionView(position, 1, text, "short", null),
    };
  }

  /** The last HISTORY_LIMIT messages of the chat, oldest first (what the engine sees). */
  private historyOf(session: SessionFull) {
    return session.turns
      .flatMap((t) => [...t.attempts].sort((a, b) => a.attemptNo - b.attemptNo))
      .flatMap((a) => [
        { role: "ai" as const, text: a.aiQuestion },
        { role: "user" as const, text: a.transcript ?? "" },
      ])
      .slice(-HISTORY_LIMIT);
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

    // Our own model hears the answer far better than the browser does; the browser's text is the fallback.
    const heard = cfg.liveStt && file ? await this.engine.transcribe(file.buffer) : null;
    const transcript = heard ?? body.transcript.trim();

    // At any question the learner can say they want to finish. They are asked first, as an ended chat stays ended.
    const isBonus = turn.position > session.totalTurns;
    const asked = turn.currentPrompt === END_CONFIRM_TEXT;
    if (asked && isEndYes(transcript)) {
      if (session.turnsCompleted > 0) await this.finishSession(sessionId);
      // nothing answered yet: there is nothing to report on
      else await this.prisma.roleplaySession.update({ where: { id: sessionId }, data: { status: "abandoned" } });
      return {
        status: "COMPLETED",
        decision: "COMPLETE",
        turnsCompleted: session.turnsCompleted,
        totalTurns: session.totalTurns,
        reaction: "",
        debug: {
          quality: "ok",
          durationOk: true,
          hasReason: false,
          provider: "end request",
          fallback: false,
          durationS: Math.round(body.durationMs / 100) / 10,
          transcript,
        },
      };
    }
    if (asked) {
      const previous = this.promptBefore(turn);
      const resumed = `${END_DECLINED_LEAD} ${previous}`;
      if (isEndNo(transcript)) return this.say(session, turn, attemptNo, resumed, body, transcript);
      // neither yes nor no: they went on with their answer
      turn.currentPrompt = resumed;
    }
    const declined = turn.currentPrompt.startsWith(END_DECLINED_LEAD);
    if (
      (isBonus || wordCount(transcript) <= MAX_END_REQUEST_WORDS) &&
      asksToEnd(transcript) &&
      (!declined || namesTheChat(transcript))
    ) {
      return this.say(session, turn, attemptNo, END_CONFIRM_TEXT, body, transcript);
    }

    const audioKey = file ? await this.audio.save(sessionId, turn.position, attemptNo, file) : null;
    const measured = audioKey ? await this.audio.measureSeconds(audioKey) : null;
    const clientS = Math.max(0, body.durationMs / 1000);
    const durationS = Math.min(measured ?? clientS, cfg.audioMaxSeconds * 2);

    // Question 5 ends the required part (then the learner chooses). Bonus questions (6, 7, ...) have no nudges
    // and no depth rule, and end only when the learner ends the chat or the cap is reached.
    const isCoreLast = turn.position === session.totalTurns;
    const isExtra = turn.position > session.totalTurns;
    const isLast = isCoreLast || (isExtra && turn.position - session.totalTurns >= cfg.maxExtraTurns);
    const forceAdvance = isExtra || turn.nudgesUsed >= cfg.maxNudges;
    const scenario = session.scenario as unknown as EngineScenario;
    const history = this.historyOf(session);

    // The engine decides; if it is down, simple rules decide, so the session never gets stuck.
    let fallback = false;
    let provider = "engine";
    let engineResult: EngineNextResult | null = null;
    try {
      engineResult = await this.engine.next({
        scenario,
        session_id: session.id,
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
      maxNudges: isExtra ? 0 : cfg.maxNudges,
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

      const debug = {
        quality,
        durationOk,
        hasReason,
        provider,
        fallback,
        durationS: Math.round(durationS * 10) / 10,
        ...(heard ? { transcript: heard } : {}),
      };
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
          totalTurns: session.totalTurns,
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

        if (decision === "complete" && isCoreLast) {
          // The required questions are done. The chat stays open: the learner chooses to continue or end.
          await tx.roleplaySession.update({
            where: { id: sessionId },
            data: { turnsCompleted, phase: "checkpoint", coreCompletedAt: new Date(), checkpointTries: 0 },
          });
          out = {
            status: "ACTIVE",
            decision: "CHECKPOINT",
            turnsCompleted,
            totalTurns: session.totalTurns,
            reaction,
            checkpoint: { text: CHECKPOINT_TEXT, voice: true },
            debug,
          };
        } else if (decision === "complete") {
          // The bonus-question cap was reached.
          await tx.roleplaySession.update({
            where: { id: sessionId },
            data: { turnsCompleted, status: "assessing", completedAt: new Date() },
          });
          out = {
            status: "COMPLETED",
            decision: "COMPLETE",
            turnsCompleted,
            totalTurns: session.totalTurns,
            reaction,
            debug,
          };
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
            totalTurns: session.totalTurns,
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

  /** The question that was open before the learner was asked about ending. */
  private promptBefore(turn: SessionFull["turns"][number]): string {
    const last = [...turn.attempts].sort((a, b) => b.attemptNo - a.attemptNo)[0];
    const snapshot = last?.responseSnapshot as unknown as AnswerResponse | null | undefined;
    return (turn.nudgesUsed > 0 && snapshot?.question?.text) || turn.question;
  }

  /** Says something about the open question. Nothing is scored and no attempt or nudge is used up. */
  private async say(
    session: SessionFull,
    turn: SessionFull["turns"][number],
    attemptNo: number,
    text: string,
    body: AnswerBody,
    transcript: string,
  ): Promise<AnswerResponse> {
    await this.prisma.roleplayTurn.update({ where: { id: turn.id }, data: { currentPrompt: text } });
    return {
      status: "ACTIVE",
      decision: "NUDGE",
      turnsCompleted: session.turnsCompleted,
      totalTurns: session.totalTurns,
      nudgesLeft: Math.max(0, roleplayConfig().maxNudges - turn.nudgesUsed),
      reaction: "",
      question: this.questionView(turn.position, attemptNo, text, turn.questionType, turn.minSeconds),
      debug: {
        quality: "ok",
        durationOk: true,
        hasReason: false,
        provider: "end request",
        fallback: false,
        durationS: Math.round(body.durationMs / 100) / 10,
        transcript,
      },
    };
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
    let checkpoint: { text: string; voice: boolean } | undefined;
    if (session.status === "active" && session.phase === "checkpoint") {
      checkpoint = { text: CHECKPOINT_TEXT, voice: session.checkpointTries < CHECKPOINT_VOICE_TRIES };
      messages.push({ role: "ai", text: CHECKPOINT_TEXT });
    }
    return {
      id: session.id,
      mode: session.mode,
      topicTitle: session.topicTitle,
      scenario: session.scenario,
      status: session.status,
      phase: session.phase,
      turnsCompleted: session.turnsCompleted,
      totalTurns: session.totalTurns,
      question,
      checkpoint,
      messages,
    };
  }
}
