import { describe, expect, it } from "vitest";
import { applyTick, COMPLETE_AT, emptyProgress, progressKey } from "./video-progress";

const now = new Date("2026-12-11T10:00:00Z");

describe("applyTick", () => {
  it("marks a started video as in progress and keeps the resume point", () => {
    const p = applyTick(emptyProgress(), 30.7, 120, false, now);
    expect(p.status).toBe("in_progress");
    expect(p.watchedSec).toBe(30);
    expect(p.percent).toBe(26);
    expect(p.watchCount).toBe(0);
    expect(p.lastWatchedAt).toBe(now.toISOString());
  });

  it(`completes at ${COMPLETE_AT}% without counting a full watch`, () => {
    const p = applyTick(emptyProgress(), 108, 120, false, now);
    expect(p.status).toBe("completed");
    expect(p.watchCount).toBe(0);
  });

  it("counts a full watch on end and restarts from 0 next time", () => {
    const p = applyTick(emptyProgress(), 120, 120, true, now);
    expect(p).toMatchObject({ status: "completed", percent: 100, watchCount: 1, watchedSec: 0 });
    expect(applyTick(p, 120, 120, true, now).watchCount).toBe(2);
  });

  it("never lowers the percent or un-completes after seeking back", () => {
    const done = applyTick(emptyProgress(), 120, 120, true, now);
    const back = applyTick(done, 10, 120, false, now);
    expect(back.percent).toBe(100);
    expect(back.status).toBe("completed");
    expect(back.watchedSec).toBe(10);
  });

  it("keeps resuming from 0 when the page is left at the end of a finished video", () => {
    const done = applyTick(emptyProgress(), 120, 120, true, now);
    const leave = applyTick(done, 119.6, 120, false, now);
    expect(leave.watchedSec).toBe(0);
    expect(leave.watchCount).toBe(1);
    expect(leave.status).toBe("completed");
  });

  it("keeps the old percent when the duration is unknown", () => {
    const p = applyTick({ ...emptyProgress(), percent: 40 }, 50, 0, false, now);
    expect(p.percent).toBe(40);
    expect(Number.isNaN(p.percent)).toBe(false);
  });
});

describe("progressKey", () => {
  it("keeps users, lessons and videos apart", () => {
    expect(progressKey("u1", "c1l1", "vid")).not.toBe(progressKey("u2", "c1l1", "vid"));
    expect(progressKey("u1", "c1l1", "vid")).not.toBe(progressKey("u1", "c1l2", "vid"));
    // a replaced video starts fresh
    expect(progressKey("u1", "c1l1", "vid")).not.toBe(progressKey("u1", "c1l1", "other"));
  });
});
