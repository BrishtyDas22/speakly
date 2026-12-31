import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { allowAttempt } from "../auth/rate-limit";
import { type Answer, ASSESS_SECONDS, QUESTIONS, reasons, summarise, type Summary } from "./scoring";
import { AssessmentSpeechClient, type Recording } from "./speech.client";

export interface AssessmentResult {
  summary: Summary;
  reasons: ReturnType<typeof reasons>;
  answers: { question: string; text: string; corrections: Answer["corrections"] }[];
}

export interface AssessmentState {
  done: boolean;
  seconds: number;
  questions: readonly string[];
  /** Which questions already have an accepted answer */
  answered: boolean[];
  result: AssessmentResult | null;
}

const ATTEMPTS_PER_HOUR = 20;

@Injectable()
export class FirstAssessmentService {
  private readonly busy = new Set<string>();

  constructor(
    private readonly db: PrismaService,
    private readonly speech: AssessmentSpeechClient,
  ) {}

  async state(userId: string): Promise<AssessmentState> {
    const row = await this.db.firstAssessment.findUnique({ where: { userId } });
    const answers = (row?.answers ?? []) as unknown as (Answer | null)[];
    return {
      done: !!row?.completedAt,
      seconds: ASSESS_SECONDS,
      questions: QUESTIONS,
      answered: QUESTIONS.map((_, i) => !!answers[i]),
      result: (row?.result ?? null) as unknown as AssessmentResult | null,
    };
  }

  /** Analyses one answer and keeps the text and numbers, never the audio. */
  async answer(userId: string, question: string, audio: Recording | undefined): Promise<AssessmentState> {
    const index = Number(question);
    if (!Number.isInteger(index) || index < 0 || index >= QUESTIONS.length) {
      throw new NotFoundException("There is no such question.");
    }
    if (!audio?.buffer.length) throw new BadRequestException("Send the recording in the 'audio' field.");
    if (!/^(audio\/|video\/webm)/i.test(audio.mimetype)) {
      throw new BadRequestException("The file is not an audio recording.");
    }
    if (this.busy.has(userId)) throw new ConflictException("Your last answer is still being checked.");
    this.busy.add(userId);
    try {
      const row = await this.db.firstAssessment.findUnique({ where: { userId } });
      if (row?.completedAt) throw new ConflictException("You have already finished the assessment.");
      if (!(await allowAttempt(this.db, [[`assessment:${userId}`, ATTEMPTS_PER_HOUR]], 60))) {
        throw new HttpException("Too many tries. Please wait an hour.", HttpStatus.TOO_MANY_REQUESTS);
      }
      const heard = await this.speech.analyse(audio, QUESTIONS[index]);
      if (heard.duration > ASSESS_SECONDS + 15) throw new BadRequestException("The recording is too long.");
      const before = (row?.answers ?? []) as unknown as (Answer | null)[];
      const answers = QUESTIONS.map((_, i) => (i === index ? heard : (before[i] ?? null))) as unknown as object[];
      await this.db.firstAssessment.upsert({
        where: { userId },
        create: { userId, answers },
        update: { answers },
      });
    } finally {
      this.busy.delete(userId);
    }
    return this.state(userId);
  }

  /** The level is worked out here, on the server, from the saved answers. */
  async finish(userId: string): Promise<AssessmentState> {
    const row = await this.db.firstAssessment.findUnique({ where: { userId } });
    if (row?.completedAt) return this.state(userId);
    const saved = (row?.answers ?? []) as unknown as (Answer | null)[];
    const answers = saved.filter((a): a is Answer => !!a);
    if (answers.length < QUESTIONS.length) throw new BadRequestException("Answer all the questions first.");
    const summary = summarise(answers);
    const result: AssessmentResult = {
      summary,
      reasons: reasons(summary),
      answers: answers.map((a, i) => ({ question: QUESTIONS[i], text: a.text, corrections: a.corrections })),
    };
    await this.db.firstAssessment.update({
      where: { userId },
      data: { result: result as unknown as Prisma.InputJsonObject, completedAt: new Date() },
    });
    return this.state(userId);
  }
}
