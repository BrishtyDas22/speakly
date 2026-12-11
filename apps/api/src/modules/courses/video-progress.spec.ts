import { BadRequestException } from "@nestjs/common";
import { applyTick, emptyProgress, parseTick } from "./video-progress";

const now = new Date("2026-12-11T10:00:00Z");

describe("applyTick", () => {
  it("saves the resume position and percent while watching", () => {
    const p = applyTick(emptyProgress(), 30, 120, false, now);
    expect(p).toEqual({
      status: "in_progress",
      watchedSec: 30,
      percent: 25,
      watchCount: 0,
      lastWatchedAt: "2026-12-11T10:00:00.000Z",
    });
  });

  it("never lowers the furthest point when the learner seeks back", () => {
    const p = applyTick(applyTick(emptyProgress(), 90, 120, false, now), 10, 120, false, now);
    expect(p.percent).toBe(75);
    expect(p.watchedSec).toBe(10);
  });

  it("counts as watched at 90%, and a full watch restarts from 0", () => {
    expect(applyTick(emptyProgress(), 108, 120, false, now).status).toBe("completed");
    const ended = applyTick(applyTick(emptyProgress(), 60, 120, false, now), 120, 120, true, now);
    expect(ended).toMatchObject({ status: "completed", watchedSec: 0, percent: 100, watchCount: 1 });
    expect(applyTick(ended, 5, 120, false, now).status).toBe("completed");
  });
});

describe("parseTick", () => {
  it("accepts a player report and keeps the position inside the video", () => {
    expect(parseTick({ youtubeId: "03S22a4K18I", positionSec: 125.4, durationSec: 120 })).toEqual({
      youtubeId: "03S22a4K18I",
      positionSec: 120,
      durationSec: 120,
      ended: false,
    });
  });

  it.each([
    ["a bad video id", { youtubeId: "x", positionSec: 1, durationSec: 2 }],
    ["a negative position", { youtubeId: "03S22a4K18I", positionSec: -1, durationSec: 2 }],
    ["a missing duration", { youtubeId: "03S22a4K18I", positionSec: 1 }],
    ["ended as text", { youtubeId: "03S22a4K18I", positionSec: 1, durationSec: 2, ended: "yes" }],
  ])("rejects %s", (_case, body) => {
    expect(() => parseTick(body)).toThrow(BadRequestException);
  });
});
