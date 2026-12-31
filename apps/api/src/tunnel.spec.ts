// Reading the quick tunnel's address from cloudflared, with a fake cloudflared.
import { useTunnelAddress } from "./tunnel";

const answer = (hostname: string) => ({ ok: true, json: () => Promise.resolve({ hostname }) });

describe("useTunnelAddress", () => {
  const before = { ...process.env };
  const realFetch = global.fetch;
  const fetchMock = jest.fn();
  const onChange = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    process.env.TUNNEL_METRICS_URL = "http://cloudflared:2000";
    process.env.WEB_ORIGIN = "http://localhost:3000";
    fetchMock.mockReset();
    onChange.mockReset();
    global.fetch = fetchMock as typeof fetch;
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });
  afterAll(() => {
    process.env = before;
    global.fetch = realFetch;
  });

  it("does nothing without TUNNEL_METRICS_URL", async () => {
    delete process.env.TUNNEL_METRICS_URL;
    await useTunnelAddress(onChange);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(process.env.WEB_ORIGIN).toBe("http://localhost:3000");
  });

  it("waits for cloudflared, then uses its address as WEB_ORIGIN", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("not up"))
      .mockResolvedValueOnce(answer(""))
      .mockResolvedValue(answer("a.trycloudflare.com"));
    const done = useTunnelAddress(onChange);
    await jest.advanceTimersByTimeAsync(4_000);
    await done;
    expect(fetchMock).toHaveBeenCalledWith("http://cloudflared:2000/quicktunnel", expect.anything());
    expect(process.env.WEB_ORIGIN).toBe("https://a.trycloudflare.com");
  });

  it("gives up when no address ever comes", async () => {
    fetchMock.mockRejectedValue(new Error("not up"));
    const done = expect(useTunnelAddress(onChange)).rejects.toThrow("tunnel");
    await jest.advanceTimersByTimeAsync(60_000);
    await done;
  });

  it("reports a new address, and only a new one", async () => {
    fetchMock.mockResolvedValue(answer("a.trycloudflare.com"));
    await useTunnelAddress(onChange);
    await jest.advanceTimersByTimeAsync(30_000);
    fetchMock.mockRejectedValueOnce(new Error("restarting"));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(onChange).not.toHaveBeenCalled();
    fetchMock.mockResolvedValue(answer("b.trycloudflare.com"));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(onChange).toHaveBeenCalled();
  });
});
