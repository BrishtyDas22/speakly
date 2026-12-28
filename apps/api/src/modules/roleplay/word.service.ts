import { HttpStatus, Injectable } from "@nestjs/common";
import { EngineClient } from "./engine.client";
import { RoleplayException } from "./roleplay.errors";

export interface WordInfo {
  word: string;
  say: string;
  meaning: string;
  example: string;
}

const WORD = /^[a-z][a-z'-]{0,29}$/;
const KEPT_WORDS = 2000;
/** New words one learner may look up in a day. Each costs one request of the free model allowance. */
export const DAILY_LOOKUPS = 60;

/** The word pop-up. A word is asked from the model once, then answered from memory until the API restarts. */
@Injectable()
export class WordService {
  private readonly kept = new Map<string, WordInfo>();
  private readonly used = new Map<string, number>();

  constructor(private readonly engine: EngineClient) {}

  async lookUp(userId: string, raw: string): Promise<WordInfo> {
    const word = raw.toLowerCase().replace(/’/g, "'");
    if (!WORD.test(word)) throw new RoleplayException("INVALID_REQUEST", "That is not a word.", HttpStatus.BAD_REQUEST);
    const known = this.kept.get(word);
    if (known) return known;

    const today = new Date().toISOString().slice(0, 10);
    // only today's counts matter
    for (const old of this.used.keys()) if (!old.startsWith(today)) this.used.delete(old);
    const key = `${today} ${userId}`;
    const count = this.used.get(key) ?? 0;
    if (count >= DAILY_LOOKUPS)
      throw new RoleplayException("RATE_LIMITED", "No more new words today.", HttpStatus.TOO_MANY_REQUESTS);
    this.used.set(key, count + 1);

    let info: WordInfo;
    try {
      info = await this.engine.word(word);
    } catch {
      throw new RoleplayException(
        "ENGINE_UNAVAILABLE",
        "The word can't be looked up right now.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    if (this.kept.size >= KEPT_WORDS) this.kept.delete(this.kept.keys().next().value as string);
    this.kept.set(word, info);
    return info;
  }
}
