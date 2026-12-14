import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { roleplayConfig } from "./roleplay.config";
import { RoleplayException } from "./roleplay.errors";

const run = promisify(execFile);

/** The part of a multer file this service needs. */
export interface UploadedAudio {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

const CONTENT_TYPES: Record<string, string> = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp4: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

@Injectable()
export class AudioService {
  private readonly log = new Logger("AudioService");
  private ffmpegChecked: boolean | null = null;

  /** Stores the original file outside the database; the database keeps only the returned key. */
  async save(sessionId: string, position: number, attempt: number, file: UploadedAudio): Promise<string> {
    const cfg = roleplayConfig();
    const type = file.mimetype.split(";")[0].trim().toLowerCase(); // "audio/webm;codecs=opus"
    const ext = EXTENSIONS[type];
    if (!ext) {
      throw new RoleplayException("INVALID_REQUEST", "Audio must be webm, ogg or mp4.", HttpStatus.BAD_REQUEST);
    }
    if (file.size > cfg.audioMaxBytes) {
      throw new RoleplayException("AUDIO_TOO_LARGE", "Audio is larger than 5 MB.", HttpStatus.PAYLOAD_TOO_LARGE);
    }
    const key = join(sessionId, `q${position}-a${attempt}.${ext}`);
    const path = this.absolute(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.buffer);
    return key;
  }

  /** Absolute path of a stored key. Refuses anything that would leave the audio folder. */
  absolute(key: string): string {
    const root = resolve(roleplayConfig().audioDir);
    const full = resolve(root, key);
    if (full !== root && !full.startsWith(root + sep)) {
      throw new RoleplayException("INVALID_REQUEST", "Bad audio key.", HttpStatus.BAD_REQUEST);
    }
    return full;
  }

  contentTypeOf(key: string): string {
    return CONTENT_TYPES[key.split(".").pop() ?? ""] ?? "application/octet-stream";
  }

  /** True when ffmpeg and ffprobe can be run (they are needed to measure and convert audio). */
  async ffmpegAvailable(): Promise<boolean> {
    if (this.ffmpegChecked !== null) return this.ffmpegChecked;
    const cfg = roleplayConfig();
    try {
      await run(cfg.ffprobePath, ["-version"], { timeout: 5000 });
      await run(cfg.ffmpegPath, ["-version"], { timeout: 5000 });
      this.ffmpegChecked = true;
    } catch {
      this.ffmpegChecked = false;
      this.log.warn(
        "ffmpeg/ffprobe not found: answer length falls back to the browser's timer and audio is not converted.",
      );
    }
    return this.ffmpegChecked;
  }

  /** Real length of the audio in seconds, measured on the server. Null when ffprobe is not available. */
  async measureSeconds(key: string): Promise<number | null> {
    if (!(await this.ffmpegAvailable())) return null;
    try {
      const { stdout } = await run(
        roleplayConfig().ffprobePath,
        ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", this.absolute(key)],
        { timeout: 10000 },
      );
      const seconds = Number.parseFloat(stdout.trim());
      return Number.isFinite(seconds) ? seconds : null;
    } catch {
      return null; // corrupt audio: the caller keeps the client's value and the assessment will say why it failed
    }
  }

  /** Converts to WAV, 16 kHz, mono, 16-bit PCM: the only format the assessment service accepts. Returns the new key. */
  async toWav(key: string): Promise<string> {
    const wavKey = key.replace(/\.[^.]+$/, "") + ".wav";
    if (wavKey === key) return key;
    await run(
      roleplayConfig().ffmpegPath,
      ["-y", "-i", this.absolute(key), "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", this.absolute(wavKey)],
      { timeout: 60000 },
    );
    return wavKey;
  }
}
