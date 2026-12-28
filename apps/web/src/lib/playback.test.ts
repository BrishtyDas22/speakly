import { describe, expect, it, vi } from "vitest";
import { hasSound, pauseAll, takeOver } from "./playback";

describe("playback", () => {
  it("pauses the sound before when another starts", () => {
    const first = vi.fn();
    const second = vi.fn();
    takeOver(first);
    takeOver(first);
    expect(first).not.toHaveBeenCalled();
    takeOver(second);
    expect(first).toHaveBeenCalledTimes(1);
    expect(hasSound(second)).toBe(true);
    pauseAll();
    expect(second).toHaveBeenCalledTimes(1);
    expect(hasSound(second)).toBe(false);
  });
});
