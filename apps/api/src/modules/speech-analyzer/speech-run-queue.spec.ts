import { SpeechRunQueue } from "./speech-run-queue";

/** A task that stays running until `finish()` is called. */
function gate() {
  let finish!: () => void;
  const done = new Promise<void>((resolve) => (finish = resolve));
  const started = jest.fn();
  return { finish, started, task: () => (started(), done) };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

describe("SpeechRunQueue", () => {
  it("runs at most `limit` tasks at the same time and the rest wait in order", async () => {
    const queue = new SpeechRunQueue(() => 2);
    const [a, b, c, d] = [gate(), gate(), gate(), gate()];
    for (const g of [a, b, c, d]) void queue.run(g.task);
    await tick();

    expect([a, b, c, d].map((g) => g.started.mock.calls.length)).toEqual([1, 1, 0, 0]);

    a.finish();
    await tick();
    expect([c, d].map((g) => g.started.mock.calls.length)).toEqual([1, 0]);

    b.finish();
    await tick();
    expect(d.started).toHaveBeenCalledTimes(1);
  });

  it("does not let a newcomer jump the queue when a place is freed", async () => {
    const queue = new SpeechRunQueue(() => 1);
    const [a, b, late] = [gate(), gate(), gate()];
    void queue.run(a.task);
    void queue.run(b.task);
    await tick();

    a.finish();
    void queue.run(late.task); // arrives right when `a` is done
    await tick();

    expect(b.started).toHaveBeenCalledTimes(1);
    expect(late.started).not.toHaveBeenCalled();
  });

  it("frees the place when a task throws", async () => {
    const queue = new SpeechRunQueue(() => 1);
    await expect(queue.run(() => Promise.reject(new Error("x")))).rejects.toThrow("x");

    const next = gate();
    void queue.run(next.task);
    await tick();
    expect(next.started).toHaveBeenCalledTimes(1);
  });

  it("always lets at least one task run, even with a bad setting", async () => {
    const queue = new SpeechRunQueue(() => 0);
    const only = gate();
    void queue.run(only.task);
    await tick();
    expect(only.started).toHaveBeenCalledTimes(1);
  });
});
