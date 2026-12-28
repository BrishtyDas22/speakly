/** The form the speech assessment service reads: 16 kHz, mono, 16-bit WAV. */
const HEADER = 44;
const RATE = 16000;
export const BYTES_PER_SECOND = RATE * 2;

/** The speech service takes at most 120 s of audio in one call. */
export const PART_SECONDS = 115;
/** A long part is cut at the quietest place in its last seconds, so that no word is cut in half. */
const SEARCH_SECONDS = 15;
const WINDOW_BYTES = BYTES_PER_SECOND / 5;

/**
 * The same audio with a plain 44 byte header, or null when it is not a 16 kHz mono 16-bit WAV. ffmpeg writes
 * other chunks before the audio, so the chunks are walked to find it.
 */
export function readSpeechWav(wav: Buffer): Buffer | null {
  if (wav.length <= 12 || wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }
  let format: Buffer | null = null;
  for (let at = 12; at + 8 <= wav.length; ) {
    const name = wav.toString("ascii", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    const body = wav.subarray(at + 8, at + 8 + size);
    if (name === "fmt ") format = body;
    if (name === "data") {
      const ok = format && format.readUInt16LE(2) === 1 && format.readUInt32LE(4) === RATE;
      if (!ok || format!.readUInt16LE(14) !== 16 || body.length === 0) return null;
      const header = Buffer.alloc(HEADER);
      header.write("RIFF", 0, "ascii");
      header.write("WAVEfmt ", 8, "ascii");
      header.writeUInt32LE(16, 16);
      format!.copy(header, 20, 0, 16);
      header.write("data", 36, "ascii");
      return withHeader(header, body);
    }
    at += 8 + size + (size % 2);
  }
  return null;
}

export const secondsOf = (wav: Buffer) => (wav.length - HEADER) / BYTES_PER_SECOND;

function withHeader(header: Buffer, samples: Buffer): Buffer {
  const out = Buffer.concat([header, samples]);
  out.writeUInt32LE(36 + samples.length, 4);
  out.writeUInt32LE(samples.length, 40);
  return out;
}

function quietest(data: Buffer, from: number, to: number): number {
  let best = to;
  let lowest = Infinity;
  for (let at = from; at + WINDOW_BYTES <= to; at += WINDOW_BYTES) {
    let loudness = 0;
    for (let i = at; i < at + WINDOW_BYTES; i += 2) loudness += Math.abs(data.readInt16LE(i));
    if (loudness < lowest) {
      lowest = loudness;
      best = at + WINDOW_BYTES / 2;
    }
  }
  return best;
}

/** The recording as parts the speech service accepts, in order. */
export function splitWav(wav: Buffer): Buffer[] {
  const header = wav.subarray(0, HEADER);
  let data = wav.subarray(HEADER);
  const parts: Buffer[] = [];
  const max = PART_SECONDS * BYTES_PER_SECOND;
  while (data.length > max) {
    // never leave a last part too short for the service
    const to = Math.min(max, data.length - 2 * BYTES_PER_SECOND);
    const cut = quietest(data, to - SEARCH_SECONDS * BYTES_PER_SECOND, to);
    parts.push(withHeader(header, data.subarray(0, cut)));
    data = data.subarray(cut);
  }
  parts.push(withHeader(header, data));
  return parts;
}
