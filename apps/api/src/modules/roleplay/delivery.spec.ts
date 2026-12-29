import { computeDelivery, pauseScore, paceScore } from "./delivery";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("paceScore and pauseScore", () => {
  it("is 100 inside 110 to 160 words a minute and falls off on both sides", () => {
    expect(paceScore(142)).toBe(100);
    expect(paceScore(85)).toBe(50);
    expect(paceScore(190)).toBe(50);
    expect(paceScore(40)).toBe(0);
    expect(paceScore(250)).toBe(0);
  });
  it("is 100 up to two long pauses a minute, then falls to 0 at ten", () => {
    expect(pauseScore(0)).toBe(100);
    expect(pauseScore(2)).toBe(100);
    expect(pauseScore(6)).toBe(50);
    expect(pauseScore(10)).toBe(0);
    expect(pauseScore(14)).toBe(0);
  });
  it("allows one a minute when only pauses of 2.2 seconds or more are counted", () => {
    const d = computeDelivery([
      { transcript: words(70), seconds: 30, pauses: { measurable: true, long_pauses: 1, threshold: 2.2 } },
    ]);
    expect([d?.longPauseSeconds, d?.pauseAllowance, d?.pauseScore]).toEqual([2.2, 1, 88]);
  });
});

describe("computeDelivery", () => {
  it("is null when there is no audio length", () => {
    expect(computeDelivery([])).toBeNull();
    expect(computeDelivery([{ transcript: "hello", seconds: 0 }])).toBeNull();
  });

  it("averages pace and pauses over the answers", () => {
    const d = computeDelivery([
      { transcript: words(35), seconds: 15, pauses: { measurable: true, long_pauses: 1, longest: 1.4 } }, // 140 wpm
      { transcript: words(35), seconds: 15, pauses: { measurable: true, long_pauses: 0, longest: 0 } },
    ]);
    expect(d?.paceWpm).toBe(140);
    expect(d?.paceScore).toBe(100);
    expect(d?.longPauses).toBe(1);
    expect(d?.pausesPerMinute).toBe(2); // 1 pause in 30 s
    expect(d?.pauseScore).toBe(100);
    expect(d?.longestPauseSeconds).toBe(1.4);
    expect(d?.score).toBe(100);
  });

  it("scores pace alone when the pauses could not be measured", () => {
    const d = computeDelivery([
      { transcript: words(35), seconds: 15, pauses: { measurable: false, long_pauses: null } },
      { transcript: words(35), seconds: 15 },
    ]);
    expect(d?.pausesPerMinute).toBeNull();
    expect(d?.longPauses).toBeNull();
    expect(d?.pauseScore).toBeNull();
    expect(d?.score).toBe(100);
  });

  it("counts the fillers in the transcript without scoring them", () => {
    const d = computeDelivery([
      {
        transcript: `Um, I think, uh, ${words(32)} and, ummm, yes`,
        seconds: 15,
        pauses: { measurable: true, long_pauses: 0 },
      },
    ]);
    expect(d?.fillersHeard).toBe(3);
    expect(d?.score).toBe(100);
  });

  it("prefers the filler model's count to the transcript", () => {
    const all = computeDelivery([{ transcript: "um yes", seconds: 10, fillers: 4 }]);
    expect(all).toMatchObject({ fillersHeard: 4, fillersFromModel: true });
    const some = computeDelivery([
      { transcript: "um yes", seconds: 10, fillers: 4 },
      { transcript: "uh no", seconds: 10 },
    ]);
    expect(some).toMatchObject({ fillersHeard: 5, fillersFromModel: false });
  });

  it("takes the pace from the audio when the transcript lost words", () => {
    // 34 words came back for 34 s of speech that held about 78 words
    const d = computeDelivery([
      { transcript: words(34), seconds: 34, audioWords: 78, pauses: { measurable: true, long_pauses: 2 } },
    ]);
    expect(d?.paceFromAudio).toBe(true);
    expect(d?.paceWpm).toBe(138);
    expect(d?.paceScore).toBe(100);
  });

  it("keeps the transcript pace when it agrees with the audio", () => {
    const d = computeDelivery([{ transcript: words(66), seconds: 30, audioWords: 72 }]);
    expect(d?.paceFromAudio).toBe(false);
    expect(d?.paceWpm).toBe(132);
  });

  it("scores a slow, hesitant session low", () => {
    const d = computeDelivery([
      { transcript: words(23), seconds: 15, pauses: { measurable: true, long_pauses: 3, longest: 2.1 } }, // 92 wpm, 12 pauses a minute
    ]);
    expect(d?.paceWpm).toBe(92);
    expect(d?.pauseScore).toBe(0);
    expect(d?.score).toBeLessThan(55);
  });
});
