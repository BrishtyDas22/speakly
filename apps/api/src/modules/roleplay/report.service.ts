import { Injectable, Logger } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import type { AssessmentTurn } from "./assessment/assessment.types";
import { wordCount } from "./flow";
import { PrismaService } from "./prisma.service";
import { roleplayConfig } from "./roleplay.config";

export type JobOutcome = "done" | "failed" | "not_assessed";

/** What the report needs to know about one turn (its final answer and the assessment result). */
export interface TurnReportInput {
  position: number;
  question: string;
  outcome: JobOutcome;
  turn?: AssessmentTurn | null;
  /** The assessment model's own transcript; the browser transcript is used when it is missing. */
  transcript?: string | null;
  seconds?: number | null;
  reason?: string | null;
}

export const NOT_AVAILABLE = "NOT_AVAILABLE" as const;

export interface RoleplayReport {
  overall: number | null;
  grammar: { average: number | null };
  relevance: { average: number | null; labels: Record<string, number> };
  politeness: { average: number | null };
  fluency: { paceWpm: number | null; hints: number; hintList: string[] };
  /** Not provided by the assessment service for conversation answers yet; shown as not available. */
  pronunciation: typeof NOT_AVAILABLE;
  vocabulary: typeof NOT_AVAILABLE;
  tone: typeof NOT_AVAILABLE;
  corrections: { position: number; said: string; corrected: string }[];
  directCommands: string[];
  informalWords: string[];
  turns: {
    position: number;
    question: string;
    status: JobOutcome;
    grammar: number | null;
    relevance: number | null;
    relevanceLabel: string | null;
    politeness: number | null;
  }[];
  failedTurns: { position: number; reason: string }[];
  notAssessedTurns: { position: number; reason: string }[];
  /** True when the scores came from the fake mock assessment (ASSESSMENT_MODE=mock). */
  mock: boolean;
  generatedAt: string;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const average = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const unique = (items: string[]): string[] => [...new Set(items)];

/**
 * Builds the report from the per-turn results. Pure (no database), so the maths is easy to test.
 * The overall score is a weighted average of the categories that are available (default weights
 * grammar 0.4, relevance 0.4, politeness 0.2); missing categories are left out and the weights re-normalised.
 */
export function computeReport(
  inputs: TurnReportInput[],
  weights: Record<string, number>,
  now: Date = new Date(),
): RoleplayReport {
  const done = inputs.filter((i) => i.outcome === "done" && i.turn);

  const grammarScores = done.map((i) => i.turn?.grammar?.score).filter(isNum);
  const relevanceScores = done.map((i) => i.turn?.relevance?.score).filter(isNum);
  const politenessScores = done
    .filter((i) => i.turn?.wording?.has_request === true)
    .map((i) => i.turn?.wording?.request_average)
    .filter(isNum); // only answers that contain a request count; null when there is none

  const labels: Record<string, number> = {};
  for (const i of done) {
    const label = i.turn?.relevance?.label;
    if (label) labels[label] = (labels[label] ?? 0) + 1;
  }

  let words = 0;
  let seconds = 0;
  for (const i of done) {
    const s = i.turn?.seconds_audio ?? i.seconds;
    if (isNum(s) && s > 0) {
      words += wordCount(i.transcript ?? "");
      seconds += s;
    }
  }

  const averages: Record<string, number | null> = {
    grammar: average(grammarScores),
    relevance: average(relevanceScores),
    politeness: average(politenessScores),
  };
  let weighted = 0;
  let totalWeight = 0;
  for (const [key, value] of Object.entries(averages)) {
    const w = weights[key] ?? 0;
    if (value !== null && w > 0) {
      weighted += w * value;
      totalWeight += w;
    }
  }

  return {
    overall: totalWeight > 0 ? Math.round(weighted / totalWeight) : null,
    grammar: { average: averages.grammar },
    relevance: { average: averages.relevance, labels },
    politeness: { average: averages.politeness },
    fluency: {
      paceWpm: seconds > 0 ? Math.round((words / seconds) * 60) : null,
      hints: done.reduce((n, i) => n + (i.turn?.fluency_hints?.length ?? 0), 0),
      hintList: unique(done.flatMap((i) => i.turn?.fluency_hints ?? [])),
    },
    pronunciation: NOT_AVAILABLE,
    vocabulary: NOT_AVAILABLE,
    tone: NOT_AVAILABLE,
    corrections: done.flatMap((i) =>
      (i.turn?.grammar?.sentences ?? [])
        .filter((s) => s.said && s.corrected && s.said.trim() !== s.corrected.trim())
        .map((s) => ({ position: i.position, said: s.said, corrected: s.corrected })),
    ),
    directCommands: unique(done.flatMap((i) => i.turn?.wording?.direct_commands ?? [])),
    informalWords: unique(done.flatMap((i) => i.turn?.wording?.informal_words ?? [])),
    turns: inputs.map((i) => ({
      position: i.position,
      question: i.question,
      status: i.outcome,
      grammar: i.turn?.grammar?.score ?? null,
      relevance: i.turn?.relevance?.score ?? null,
      relevanceLabel: i.turn?.relevance?.label ?? null,
      politeness: i.turn?.wording?.has_request ? (i.turn.wording.request_average ?? null) : null,
    })),
    failedTurns: inputs
      .filter((i) => i.outcome === "failed")
      .map((i) => ({ position: i.position, reason: i.reason ?? "unknown" })),
    notAssessedTurns: inputs
      .filter((i) => i.outcome === "not_assessed")
      .map((i) => ({ position: i.position, reason: i.reason ?? "unknown" })),
    mock: done.some((i) => i.turn?.mock === true),
    generatedAt: now.toISOString(),
  };
}

const TERMINAL = new Set(["done", "failed", "not_assessed"]);

@Injectable()
export class ReportService {
  private readonly log = new Logger("ReportService");

  constructor(private readonly prisma: PrismaService) {}

  /** Builds and stores the report once the session is over and every assessment job has finished. */
  async buildIfReady(sessionId: string): Promise<void> {
    const session = await this.prisma.roleplaySession.findUnique({
      where: { id: sessionId },
      include: { turns: { orderBy: { position: "asc" }, include: { job: { include: { attempt: true } } } } },
    });
    if (!session || session.status === "active") return;

    const withJob = session.turns.filter((t) => t.job);
    if (withJob.length === 0 || withJob.some((t) => !TERMINAL.has(t.job?.status ?? ""))) return;
    if (session.status === "abandoned" && withJob.length < 2) return; // too little to report on

    const inputs: TurnReportInput[] = withJob.map((t) => {
      const job = t.job;
      const transcribeText = (job?.transcribeResult as { text?: string } | null)?.text;
      return {
        position: t.position,
        question: t.question,
        outcome: (job?.status ?? "failed") as JobOutcome,
        turn: (job?.turnResult as AssessmentTurn | null) ?? null,
        transcript: transcribeText || job?.attempt.transcript || "",
        seconds: job?.attempt.durationS ?? null,
        reason: job?.error ?? null,
      };
    });

    const report = computeReport(inputs, roleplayConfig().reportWeights);
    const partial = report.failedTurns.length > 0 || report.notAssessedTurns.length > 0;
    await this.prisma.roleplaySession.update({
      where: { id: sessionId },
      data: {
        report: report as unknown as Prisma.InputJsonValue,
        // An abandoned session keeps that status; the report is still available.
        ...(session.status === "abandoned" ? {} : { status: partial ? "report_partial" : "report_ready" }),
      },
    });
    this.log.log(`report built for session ${sessionId} (${partial ? "partial" : "complete"})`);
  }
}
