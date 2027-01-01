import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import type { Answer } from "./scoring";

export interface Recording {
  buffer: Buffer;
  mimetype: string;
}

interface Heard {
  transcript: { text: string; duration: number; words: { word: string; start: number; end: number }[] };
  fluency: { wpm: number; pauses: { long_total: number }; fillers: { total: number } };
}

interface Turn {
  grammar: { sentences: { said: string; corrected: string; edits: unknown[] }[] };
}

const DOWN = "We can't check your answer right now.";

/**
 * Turns one recording into an analysed answer, with the team's own services: the AI service (speech to text,
 * fluency) and the speech assessment service (grammar). A service that is down answers 503, so the web app
 * can tell "our system failed" from "record it again".
 */
@Injectable()
export class AssessmentSpeechClient {
  private readonly log = new Logger("AssessmentSpeech");

  async analyse(audio: Recording, question: string): Promise<Answer> {
    const aiUrl = (process.env.AI_SERVICE_URL ?? "http://localhost:8000").replace(/\/$/, "");
    const gradeUrl = (process.env.ASSESSMENT_URL ?? "http://127.0.0.1:8770").replace(/\/$/, "");

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio.buffer)], { type: audio.mimetype }), "answer.webm");
    const heard = await this.post<Heard>(`${aiUrl}/speech/fluency`, { body: form }, 90_000);
    const { text, words: timed, duration } = heard.transcript;
    const words = timed.length;
    if (words < 5) {
      throw new BadRequestException("We could not hear enough. Record it again and say a few sentences.");
    }

    const turn = await this.post<Turn>(
      `${gradeUrl}/api/turn`,
      {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, answer: text.slice(0, 2000), listener: "colleague" }),
      },
      35_000,
    );
    const changed = turn.grammar.sentences.filter((s) => s.edits.length > 0);

    return {
      text,
      words,
      duration,
      speakingSeconds: Math.max(0.5, timed[words - 1].end - timed[0].start),
      wpm: Math.round(heard.fluency.wpm),
      pauses: heard.fluency.pauses.long_total,
      fillers: heard.fluency.fillers.total,
      mistakes: changed.reduce((n, s) => n + s.edits.length, 0),
      corrections: changed.map((s) => ({ said: s.said, better: s.corrected })),
    };
  }

  private async post<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
    const res = await fetch(url, { ...init, method: "POST", signal: AbortSignal.timeout(timeoutMs) }).catch(() => null);
    if (res?.status === 400) throw new BadRequestException("The recording could not be read. Please record it again.");
    const body = res?.ok ? ((await res.json().catch(() => null)) as T | null) : null;
    if (!body) {
      this.log.warn(`${new URL(url).pathname} failed (${res?.status ?? "no answer"})`); // never the transcript
      throw new ServiceUnavailableException(DOWN);
    }
    return body;
  }
}
