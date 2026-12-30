import { Injectable, Logger } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import type { AssessmentTurn } from "./assessment/assessment.types";
import { EngineClient, type GrammarLesson, type PolitenessResult } from "./engine.client";
import { computeDelivery, type Delivery } from "./delivery";
import { wordCount } from "./flow";
import { grammarMark } from "./grammar-score";
import { relevanceGaps, type RelevanceGap } from "./relevance-gaps";
import {
  frequentWords,
  repeatedWords,
  sentencesOf,
  weakPhrases,
  type FrequentWord,
  type RepeatedWord,
  type WordUse,
} from "./vocabulary";
import { PrismaService } from "./prisma.service";
import { roleplayConfig } from "./roleplay.config";

export type JobOutcome = "done" | "failed" | "not_assessed";

/** What the report needs to know about one turn (its final answer and the assessment result). */
export interface TurnReportInput {
  position: number;
  question: string;
  /** What a good answer contains, written with the question. */
  hint?: string | null;
  outcome: JobOutcome;
  /** The answer's stored attempt, so the report can point at its recording. */
  attemptId?: string;
  turn?: AssessmentTurn | null;
  /** The assessment model's own transcript; the browser transcript is used when it is missing. */
  transcript?: string | null;
  seconds?: number | null;
  reason?: string | null;
  /** Who the learner was speaking to; decides how strictly politeness is judged. */
  listener?: string | null;
}

export const NOT_AVAILABLE = "NOT_AVAILABLE" as const;

export interface FlaggedWord {
  word: string;
  ipa: string | null;
  /** Where the learner said it: which recording, and the seconds within it. Missing for old results. */
  attemptId?: string;
  start?: number;
  end?: number;
}

/** One changed spot of a sentence; `at` is the position of its first word (lower case, punctuation removed). */
export interface GrammarEdit {
  said: string;
  fixed: string;
  at: number;
  kind: "change" | "remove" | "add";
}

export interface RoleplayReport {
  overall: number | null;
  grammar: { average: number | null; offTopic?: number[]; short?: number[] };
  relevance: { average: number | null; labels: Record<string, number> };
  politeness: {
    average: number | null;
    /** Who the learner was speaking to. */
    listeners?: string[];
    /** Not scored because relaxed wording between friends is normal. */
    casual?: boolean;
  };
  fluency: { paceWpm: number | null; hints: number; hintList: string[] };
  /** Pace and long pauses (not confidence); NOT_AVAILABLE when no answer has an audio length. */
  delivery: Delivery | typeof NOT_AVAILABLE;
  /** From `POST /api/speech`; NOT_AVAILABLE when no answer has a pronunciation score. */
  pronunciation: { average: number | null; weakWords: string[]; flaggedWords: FlaggedWord[] } | typeof NOT_AVAILABLE;
  /** Why there is no pronunciation score although the audio was checked. */
  pronunciationNote?: string;
  vocabulary:
    | {
        varietyPer50: number | null;
        overused: string[];
        repeated: string[];
        frequent: FrequentWord[];
        /** Repeated words with where they were said and what else could be used. */
        words?: RepeatedWord[];
        /** "very good" and the like, each with a stronger word to say instead. */
        phrases?: RepeatedWord[];
      }
    | typeof NOT_AVAILABLE;
  /** The voice reading, calm or energetic: the most common label over the answers. */
  tone: { label: string; energeticShare: number | null } | typeof NOT_AVAILABLE;
  corrections: { position: number; said: string; corrected: string; edits?: GrammarEdit[]; lesson?: GrammarLesson }[];
  directCommands: string[];
  informalWords: string[];
  turns: {
    position: number;
    question: string;
    status: JobOutcome;
    grammar: number | null;
    relevance: number | null;
    relevanceLabel: string | null;
    /** Each sentence of the answer, with its place in the recording when known. */
    sentences?: WordUse[];
    politeness: number | null;
    answer: string;
    hint: string | null;
    gaps: RelevanceGap[];
    /** Written by the language model; missing when it could not be reached, then `gaps` is shown. */
    feedback?: { shortfall: string; improve: string; example?: string };
    register?: PolitenessResult;
  }[];
  failedTurns: { position: number; reason: string }[];
  notAssessedTurns: { position: number; reason: string }[];
  /** True when the scores came from the fake mock assessment (ASSESSMENT_MODE=mock). */
  mock: boolean;
  generatedAt: string;
}

/** Start of the hint the engine gives its backup opening question (services/ai `_custom_fallback`). */
const BACKUP_OPENING_HINT = "the learner's experience or opinion about";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const average = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const unique = (items: string[]): string[] => [...new Set(items)];

/** Fewer request sentences than this in a session, and politeness is not scored. */
const MIN_REQUESTS = 2;

/** To a friend, only wording the model rates below this counts as rude. */
const RUDE_BELOW = 30;

/**
 * The politeness model reads only the words, so the listener is applied here: strict with a client or a manager, half
 * the points off with a colleague, and with a friend nothing unless it is rude (null: not scored).
 */
export function politenessFor(score: number, listener?: string | null): number | null {
  if (listener === "colleague") return Math.round(100 - (100 - score) / 2);
  if (listener === "friend") return score < RUDE_BELOW ? score : null;
  return score;
}

const politenessOf = (i: TurnReportInput): number | null => {
  const raw = i.turn?.wording?.has_request ? i.turn.wording.request_average : null;
  return isNum(raw) ? politenessFor(raw, i.listener) : null;
};

/**
 * Builds the report from the per-turn results. Pure (no database), so the maths is easy to test.
 * The overall score is a weighted average of the categories that are available (default weights
 * grammar 0.4, relevance 0.4, politeness 0.2); missing categories are left out and the weights re-normalised.
 */
export function computeReport(
  assessed: TurnReportInput[],
  weights: Record<string, number>,
  now: Date = new Date(),
): RoleplayReport {
  // The engine's backup opening only repeats the topic, so there is nothing to judge an answer's relevance against.
  const judged = assessed.map((i) =>
    i.hint?.startsWith(BACKUP_OPENING_HINT) && i.turn ? { ...i, turn: { ...i.turn, relevance: undefined } } : i,
  );
  // the grammar mark is counted here, from the mistakes, the length and whether the question was answered
  const marks = new Map(judged.map((i) => [i.position, i.turn ? grammarMark(i.turn) : null]));
  const inputs = judged.map((i) => {
    const mark = marks.get(i.position);
    return mark && i.turn ? { ...i, turn: { ...i.turn, grammar: { ...i.turn.grammar, score: mark.score } } } : i;
  });
  const done = inputs.filter((i) => i.outcome === "done" && i.turn);

  const grammarScores = done.map((i) => i.turn?.grammar?.score).filter(isNum);
  const relevanceScores = done.map((i) => i.turn?.relevance?.score).filter(isNum);
  const asked = done.filter((i) => i.turn?.wording?.has_request === true); // only answers with a request count
  const requests = asked.reduce((n, i) => n + (i.turn?.wording?.sentences?.filter((s) => s.is_request).length || 1), 0);
  // One sentence must not decide a fifth of the overall score.
  const politenessScores = requests < MIN_REQUESTS ? [] : asked.map(politenessOf).filter(isNum);
  const listeners = unique(done.flatMap((i) => (i.listener ? [i.listener] : [])));
  const casual = requests >= MIN_REQUESTS && politenessScores.length === 0 && listeners.includes("friend");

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

  const frequent = frequentWords(
    done.map((i) => i.transcript ?? ""),
    done.map((i) => i.question),
  );
  const spoken = done.map((i) => ({
    position: i.position,
    transcript: i.transcript ?? "",
    attemptId: i.attemptId,
    timings: i.turn?.speech?.timings,
  }));
  const repeatedUses = repeatedWords(
    spoken,
    done.map((i) => i.question),
  );
  const phrases = weakPhrases(spoken);
  const speech = done.map((i) => i.turn?.speech).filter((x): x is NonNullable<typeof x> => !!x);
  const pronunciationScores = speech
    .filter((x) => x.level === "ok")
    .map((x) => x.score)
    .filter(isNum);
  const varieties = done.map((i) => i.turn?.vocabulary?.variety_per_50).filter(isNum);
  const voices = speech.map((x) => x.voice).filter((v): v is NonNullable<typeof v> => !!v?.label);
  const voiceCounts: Record<string, number> = {};
  for (const v of voices) voiceCounts[v.label as string] = (voiceCounts[v.label as string] ?? 0) + 1;
  const topVoice = Object.entries(voiceCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const shares = voices.map((v) => v.energetic_share).filter(isNum);

  const delivery = computeDelivery(
    done.map((i) => ({
      transcript: i.transcript ?? "",
      seconds: i.turn?.seconds_audio ?? i.seconds ?? 0,
      pauses: i.turn?.pauses,
      audioWords: i.turn?.pace?.words_estimate,
      fillers: i.turn?.fillers,
    })),
  );

  return {
    overall: totalWeight > 0 ? Math.round(weighted / totalWeight) : null,
    grammar: {
      average: averages.grammar,
      offTopic: done.filter((i) => marks.get(i.position)?.offTopic).map((i) => i.position),
      short: done.filter((i) => marks.get(i.position)?.short).map((i) => i.position),
    },
    relevance: { average: averages.relevance, labels },
    politeness: {
      average: averages.politeness,
      ...(listeners.length > 0 && { listeners }),
      ...(casual && { casual }),
    },
    fluency: {
      // from the delivery maths, which corrects a transcript that lost words
      paceWpm: delivery?.paceWpm ?? (seconds > 0 ? Math.round((words / seconds) * 60) : null),
      hints: done.reduce((n, i) => n + (i.turn?.fluency_hints?.length ?? 0), 0),
      hintList: unique(done.flatMap((i) => i.turn?.fluency_hints ?? [])),
    },
    delivery: delivery ?? NOT_AVAILABLE,
    pronunciation:
      pronunciationScores.length > 0
        ? {
            average: average(pronunciationScores),
            weakWords: unique(speech.flatMap((x) => x.weak_words ?? [])).slice(0, 8),
            flaggedWords: [
              ...new Map(
                done.flatMap((i) =>
                  (i.turn?.speech?.flagged ?? []).map((f): [string, FlaggedWord] => [
                    f.word,
                    {
                      word: f.word,
                      ipa: f.ipa ?? null,
                      ...(i.attemptId &&
                        f.start !== undefined && { attemptId: i.attemptId, start: f.start, end: f.end }),
                    },
                  ]),
                ),
              ).values(),
            ].slice(0, 8),
          }
        : NOT_AVAILABLE,
    ...(pronunciationScores.length === 0 &&
      speech.length > 0 && {
        pronunciationNote: `Not scored: your voice could not be matched to the written words well enough to judge it fairly (${speech.length} of ${done.length} answers checked). Try a headset or a quieter place, and speak clearly into the microphone.`,
      }),
    vocabulary:
      varieties.length > 0 || frequent.length > 0 || phrases.length > 0
        ? {
            varietyPer50: average(varieties),
            frequent,
            ...(repeatedUses.length > 0 && { words: repeatedUses }),
            ...(phrases.length > 0 && { phrases }),
            overused: unique(done.flatMap((i) => (i.turn?.vocabulary?.overused ?? []).map((w) => w.word))),
            repeated: unique(done.flatMap((i) => (i.turn?.vocabulary?.repeated ?? []).map((w) => w.word))),
          }
        : NOT_AVAILABLE,
    tone: topVoice
      ? {
          label: topVoice,
          energeticShare: shares.length
            ? Math.round((shares.reduce((a, b) => a + b, 0) / shares.length) * 100) / 100
            : null,
        }
      : NOT_AVAILABLE,
    corrections: done.flatMap((i) =>
      (i.turn?.grammar?.sentences ?? [])
        .filter((s) => s.said && s.corrected && s.said.trim() !== s.corrected.trim())
        .map((s) => ({ position: i.position, said: s.said, corrected: s.corrected, edits: s.edits })),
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
      politeness: politenessOf(i),
      sentences: sentencesOf({
        position: i.position,
        transcript: i.transcript ?? "",
        attemptId: i.attemptId,
        timings: i.turn?.speech?.timings,
      }),
      answer: i.transcript ?? "",
      hint: i.hint || null,
      gaps: i.transcript ? relevanceGaps(i.question, i.transcript) : [],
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

const LESSONS_PER_CALL = 3;

const TERMINAL = new Set(["done", "failed", "not_assessed"]);

/** Whether a stored report is missing something the model writes: tips, grammar rules or word suggestions. */
function lacksModelText(report: RoleplayReport): boolean {
  const answered = report.turns.filter((t) => t.answer);
  const vocab = report.vocabulary === NOT_AVAILABLE ? undefined : report.vocabulary;
  return (
    (answered.length > 0 && !answered.some((t) => t.feedback)) ||
    report.corrections.some((c) => c.edits?.length !== 0 && !c.lesson) ||
    (!!vocab?.words?.length && vocab.words.every((w) => !w.alternatives.length)) ||
    !!vocab?.phrases?.some((p) => !p.alternatives.length)
  );
}

@Injectable()
export class ReportService {
  private readonly log = new Logger("ReportService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: EngineClient,
  ) {}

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
        hint: t.hint,
        outcome: (job?.status ?? "failed") as JobOutcome,
        attemptId: job?.attempt.id,
        turn: (job?.turnResult as AssessmentTurn | null) ?? null,
        transcript: transcribeText || job?.attempt.transcript || "",
        seconds: job?.attempt.durationS ?? null,
        reason: job?.error ?? null,
        listener: job?.attempt.listener ?? t.listener ?? (session.scenario as { listener?: string } | null)?.listener,
      };
    });

    const report = computeReport(inputs, roleplayConfig().reportWeights);
    await this.addFeedback(report, session.report as unknown as RoleplayReport | null);
    const listeners = new Map(inputs.map((i) => [i.position, i.listener]));
    await this.addPoliteness(report, listeners, session.report as unknown as RoleplayReport | null);
    await this.addLessons(report, session.level, session.report as unknown as RoleplayReport | null);
    await this.addAlternatives(report, session.level, session.report as unknown as RoleplayReport | null);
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

  private readonly refilled = new Map<string, number>();

  /**
   * The suggestion model is sometimes overloaded while a report is built. Opening that report asks again for what is
   * missing, at most once every five minutes; the page shows it the next time it is loaded.
   */
  async refill(sessionId: string): Promise<void> {
    if (Date.now() - (this.refilled.get(sessionId) ?? 0) < 5 * 60_000) return;
    const session = await this.prisma.roleplaySession.findUnique({ where: { id: sessionId } });
    const stored = session?.report as unknown as RoleplayReport | null;
    if (!session || !stored || !lacksModelText(stored)) return;
    this.refilled.set(sessionId, Date.now());
    const report = structuredClone(stored);
    await this.addFeedback(report, stored);
    await this.addLessons(report, session.level, stored);
    await this.addAlternatives(report, session.level, stored);
    await this.prisma.roleplaySession.update({
      where: { id: sessionId },
      data: { report: report as unknown as Prisma.InputJsonValue },
    });
  }

  /**
   * Adds other words for the repeated ones, suited to the learner's level. One request per session; suggestions
   * already stored are kept. Words the model has nothing better for are left out; if it cannot be reached they all
   * stay, without suggestions.
   */
  async addAlternatives(report: RoleplayReport, level: string, previous: RoleplayReport | null): Promise<void> {
    const vocab = report.vocabulary;
    if (vocab === NOT_AVAILABLE || !(vocab.words?.length || vocab.phrases?.length)) return;
    const stored = previous && previous.vocabulary !== NOT_AVAILABLE ? previous.vocabulary : undefined;
    const kept = new Map(
      [...(stored?.words ?? []), ...(stored?.phrases ?? [])]
        .filter((w) => w.alternatives.length)
        .map((w) => [w.word, w.alternatives]),
    );
    const words = vocab.words ?? [];
    // one request: the words when none has suggestions yet, and every phrase still without them
    const ask = [
      ...(words.some((w) => kept.has(w.word)) ? [] : words),
      ...(vocab.phrases ?? []).filter((p) => !kept.has(p.word)),
    ];
    let failed = false;
    if (ask.length > 0) {
      try {
        const { items } = await this.engine.alternatives({
          level,
          words: ask.map((w) => ({ word: w.word, sentences: w.uses.slice(0, 3).map((u) => u.sentence) })),
        });
        for (const i of items) kept.set(i.word.toLowerCase(), i.alternatives.slice(0, 3));
      } catch {
        failed = true;
        this.log.warn("word suggestions not available, the report lists the words without them");
      }
    }
    const suggest = (list: RepeatedWord[]) => list.map((w) => ({ ...w, alternatives: kept.get(w.word) ?? [] }));
    if (vocab.words) {
      const suggested = suggest(vocab.words);
      const useful = suggested.filter((w) => w.alternatives.length);
      vocab.words = (useful.length ? useful : suggested).slice(0, 6);
    }
    // a phrase with nothing better to say is not worth showing; after a failed request it stays, to be asked again
    if (vocab.phrases) vocab.phrases = suggest(vocab.phrases).filter((p) => failed || p.alternatives.length);
  }

  /**
   * Explains every highlighted correction: the rule with examples and a drill, the right sentence first when the
   * correction was wrong, or why it can be ignored. Stored explanations are kept, so only missing ones are asked for.
   */
  async addLessons(report: RoleplayReport, level: string, previous: RoleplayReport | null): Promise<void> {
    const key = (c: { said: string; corrected: string }) => `${c.said}\n${c.corrected}`;
    const kept = new Map((previous?.corrections ?? []).filter((c) => c.lesson).map((c) => [key(c), c.lesson]));
    for (const c of report.corrections) if (kept.has(key(c))) c.lesson = kept.get(key(c));
    const wanted = report.corrections.filter((c) => c.edits?.length !== 0).slice(0, 30);
    // a second round picks up what the model left out or could not answer
    for (let round = 0; round < 2; round++) {
      const asked = wanted.filter((c) => !c.lesson);
      // a few at a time: one long reply for a whole session does not come back before the engine gives up
      for (let first = 0; first < asked.length; first += LESSONS_PER_CALL) {
        const group = asked.slice(first, first + LESSONS_PER_CALL);
        try {
          const { items } = await this.engine.grammar({
            level,
            items: group.map((c, id) => ({ id, said: c.said.slice(0, 600), corrected: c.corrected.slice(0, 600) })),
          });
          for (const { id, valid, better, note, rule, explanation, examples, drills } of items) {
            if (!group[id]) continue;
            if (rule && (valid || better))
              group[id].lesson = { ...(!valid && { better }), rule, explanation, examples, drills };
            else if (!valid && note) group[id].lesson = { note, rule: "", explanation: "", examples: [], drills: [] };
          }
        } catch {
          this.log.warn("grammar lessons not available, the report keeps its corrections");
        }
      }
    }
  }

  /**
   * With ROLEPLAY_POLITENESS=context, each answer also gets a politeness reading that knows who was listening and what
   * came before. Shown beside the current score, which it does not change.
   */
  async addPoliteness(
    report: RoleplayReport,
    listeners: Map<number, string | null | undefined>,
    previous: RoleplayReport | null,
  ): Promise<void> {
    const kept = new Map((previous?.turns ?? []).map((t) => [t.position, t.register]));
    for (const turn of report.turns) if (kept.get(turn.position)) turn.register = kept.get(turn.position);
    if (!roleplayConfig().politenessContext) return;
    const answered = report.turns.filter((t) => t.answer);
    if (answered.length === 0 || answered.some((t) => t.register)) return;
    const turns = answered.map((turn, index) => {
      const listener = listeners.get(turn.position) || "colleague";
      const history = answered.slice(0, index).flatMap((t) => [
        { role: listener, text: t.question.slice(0, 1000) },
        { role: "learner", text: t.answer.slice(0, 1000) },
      ]);
      history.push({ role: listener, text: turn.question.slice(0, 1000) });
      return {
        utterance: turn.answer.slice(0, 1500),
        speaker_role: "learner",
        listener_role: listener,
        turn_index: turn.position - 1,
        conversation_history: history.slice(-6),
      };
    });
    try {
      const { items } = await this.engine.politeness({ turns });
      items.forEach((item, i) => {
        if (item) answered[i].register = item;
      });
    } catch {
      this.log.warn("politeness in context not available, the report keeps its score");
    }
  }

  /** Asks once per session; feedback already stored is kept, so a rebuilt report costs no further request. */
  async addFeedback(report: RoleplayReport, previous: RoleplayReport | null): Promise<void> {
    const kept = new Map((previous?.turns ?? []).map((t) => [t.position, t.feedback]));
    for (const turn of report.turns) if (kept.get(turn.position)) turn.feedback = kept.get(turn.position);
    const answers = report.turns
      .filter((t) => t.answer && !t.feedback)
      .map((t) => ({ position: t.position, question: t.question, hint: t.hint ?? "", answer: t.answer }));
    if (answers.length === 0 || [...kept.values()].some(Boolean)) return;
    try {
      const { items } = await this.engine.feedback({ answers });
      for (const { position, shortfall, improve, example } of items) {
        const turn = report.turns.find((t) => t.position === position);
        if (turn) turn.feedback = { shortfall, improve, ...(example && { example }) };
      }
    } catch {
      this.log.warn("relevance feedback not available, the report keeps its rules");
    }
  }
}
