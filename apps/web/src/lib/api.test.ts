import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

afterEach(() => vi.unstubAllGlobals());
const stub = (res: () => Response) => vi.stubGlobal("fetch", () => Promise.resolve(res()));

describe("api", () => {
  it("shows a friendly message when the server answers with HTML", async () => {
    stub(() => new Response("<html>502</html>", { status: 502 }));
    await expect(api("/auth/me")).rejects.toThrow("We couldn't reach the server. Please try again.");
  });

  it("shows the same message when the network fails", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    await expect(api("/auth/me")).rejects.toThrow("We couldn't reach the server. Please try again.");
  });

  it("passes the server's error through", async () => {
    stub(() =>
      Response.json(
        { error: { code: "bad_credentials", message: "Email or password is incorrect." } },
        { status: 401 },
      ),
    );
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      code: "bad_credentials",
      status: 401,
      message: "Email or password is incorrect.",
    });
  });

  it("returns the JSON body, and undefined for 204", async () => {
    stub(() => Response.json({ user: { id: "u1" } }));
    expect(await api("/auth/me")).toEqual({ user: { id: "u1" } });
    stub(() => new Response(null, { status: 204 }));
    expect(await api("/auth/logout", { method: "POST" })).toBeUndefined();
  });
});
