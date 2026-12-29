import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { AudioService, type UploadedAudio } from "./audio.service";
import { PrismaService } from "./prisma.service";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayException } from "./roleplay.errors";

export interface RetryResult {
  transcript: string;
  /** "um" and "uh" counted from the audio; missing when the filler model is off. */
  fillers?: number;
}

/** One saved practice recording. */
export interface SavedRetry extends RetryResult {
  id: number;
  position: number;
  createdAt: string;
}

/** Retries one learner may check in a day. Each keeps the laptop busy for several seconds. */
export const DAILY_RETRIES = 50;
/** The web proxy gives up after 30 s, so give up first and say why. */
const TIMEOUT_MS = 27_000;

/**
 * Practice only: the learner records an answer again and hears how many fillers it had. Nothing is scored. Each
 * attempt is kept beside the chat's recordings (no database table), so the learner can come back to it.
 */
const listKey = (sessionId: string) => join(sessionId, "retries.json");
// not "q1-a1.wav": that name is the converted copy of a real answer
const fileKey = (sessionId: string, id: number) => join(sessionId, `retry-${id}.wav`);

@Injectable()
export class RetryService {
  private readonly log = new Logger("RetryService");
  private readonly used = new Map<string, number>();
  /** One write at a time per chat, so two attempts cannot overwrite each other's entry. */
  private readonly writing = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audio: AudioService,
  ) {}

  async list(userId: string, sessionId: string): Promise<SavedRetry[]> {
    await this.owned(userId, sessionId);
    return this.read(sessionId);
  }

  async recording(userId: string, sessionId: string, id: number): Promise<string> {
    const found = (await this.list(userId, sessionId)).find((r) => r.id === id);
    if (!found) throw new RoleplayException("NOT_FOUND", "Recording not found.", HttpStatus.NOT_FOUND);
    return this.audio.absolute(fileKey(sessionId, found.id));
  }

  /** Checks a new recording and keeps it. Nothing is kept when the check fails. */
  async add(userId: string, sessionId: string, position: number, audio?: UploadedAudio): Promise<SavedRetry> {
    await this.owned(userId, sessionId);
    if (!Number.isInteger(position) || position < 1)
      throw new RoleplayException("INVALID_REQUEST", "Bad question number.", HttpStatus.BAD_REQUEST);
    const result = await this.check(userId, audio);

    const save = async (): Promise<SavedRetry> => {
      const all = await this.read(sessionId);
      const entry = { id: all.length + 1, position, createdAt: new Date().toISOString(), ...result };
      const path = this.audio.absolute(fileKey(sessionId, entry.id));
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, audio!.buffer);
      await writeFile(this.audio.absolute(listKey(sessionId)), JSON.stringify([...all, entry]));
      return entry;
    };
    const next = (this.writing.get(sessionId) ?? Promise.resolve()).then(save, save);
    this.writing.set(sessionId, next);
    return next;
  }

  private async owned(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.roleplaySession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });
    if (!session) throw new RoleplayException("NOT_FOUND", "Chat not found.", HttpStatus.NOT_FOUND);
  }

  private async read(sessionId: string): Promise<SavedRetry[]> {
    try {
      return JSON.parse(await readFile(this.audio.absolute(listKey(sessionId)), "utf8")) as SavedRetry[];
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
  }

  async check(userId: string, audio?: UploadedAudio): Promise<RetryResult> {
    const cfg = roleplayConfig();
    if (!audio?.buffer.length || audio.buffer.subarray(0, 4).toString() !== "RIFF")
      throw new RoleplayException("INVALID_REQUEST", "Send a WAV recording.", HttpStatus.BAD_REQUEST);
    if (cfg.assessmentMode !== "http")
      throw new RoleplayException(
        "ENGINE_UNAVAILABLE",
        "Practice needs the speech service.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );

    const today = new Date().toISOString().slice(0, 10);
    // only today's counts matter
    for (const old of this.used.keys()) if (!old.startsWith(today)) this.used.delete(old);
    const key = `${today} ${userId}`;
    const count = this.used.get(key) ?? 0;
    if (count >= DAILY_RETRIES)
      throw new RoleplayException("RATE_LIMITED", "That is enough practice for today.", HttpStatus.TOO_MANY_REQUESTS);
    this.used.set(key, count + 1);

    try {
      const res = await fetch(`${cfg.assessmentUrl}/api/fillers`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: new Uint8Array(audio.buffer),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 400)
        throw new RoleplayException(
          "INVALID_REQUEST",
          "Nothing could be heard. Try again a little louder.",
          HttpStatus.BAD_REQUEST,
        );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { text?: string; fillers?: number };
      return {
        transcript: (body.text ?? "").trim().replace(/\bi\b/g, "I"),
        ...(typeof body.fillers === "number" && { fillers: body.fillers }),
      };
    } catch (e) {
      if (e instanceof RoleplayException) throw e;
      this.log.warn(`retry check failed: ${e instanceof Error ? e.name : "error"}`);
      throw new RoleplayException(
        "ENGINE_UNAVAILABLE",
        "The recording can't be checked right now.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
