/**
 * Lets only a few analyses run at the same time. The AI service does Whisper on the CPU, so a
 * crowd of uploads at once would slow every one of them down. The others wait here, and their
 * session stays `queued` until their turn.
 */
export class SpeechRunQueue {
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  /** `limit` is read each time, so a change of the setting is picked up without a restart. */
  constructor(private readonly limit: () => number) {}

  async run(task: () => Promise<void>): Promise<void> {
    if (this.running >= Math.max(1, this.limit())) {
      // The one that finishes hands its place over, so a newcomer cannot slip in between.
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.running++;
    }
    try {
      await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}
