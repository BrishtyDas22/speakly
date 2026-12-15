import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { BadRequestException, Injectable } from "@nestjs/common";
import { speechConfig } from "./speech.config";

/** The part of a multer file this service needs. */
export interface UploadedAudio {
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

@Injectable()
export class SpeechAudioService {
  /** Stores the recording outside the database; the database keeps only the returned key. */
  async save(sessionId: string, file: UploadedAudio | undefined): Promise<string> {
    if (!file || file.size === 0) throw new BadRequestException("Send the recording in the 'audio' field.");
    const type = file.mimetype.split(";")[0].trim().toLowerCase(); // "audio/webm;codecs=opus"
    const ext = EXTENSIONS[type];
    if (!ext) throw new BadRequestException("The recording must be webm, ogg, mp4, mp3 or wav.");

    const key = `${sessionId}.${ext}`;
    const path = this.absolute(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.buffer);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.absolute(key));
  }

  /** Absolute path of a stored key. Refuses anything that would leave the audio folder. */
  absolute(key: string): string {
    const root = resolve(speechConfig().audioDir);
    const path = resolve(root, key);
    if (!path.startsWith(root + sep)) throw new BadRequestException("Bad audio key.");
    return path;
  }
}
