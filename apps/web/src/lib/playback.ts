/** One sound at a time across the app: whoever starts playing pauses the one before. */
let current: (() => void) | null = null;

/** Call just before playing. `pause` is how the next sound will stop this one. */
export function takeOver(pause: () => void): void {
  if (current !== pause) current?.();
  current = pause;
}

/** False once something else has started, for example while a recording was still loading. */
export const hasSound = (pause: () => void): boolean => current === pause;

/** Silence, for example before the microphone opens. */
export function pauseAll(): void {
  current?.();
  current = null;
}
