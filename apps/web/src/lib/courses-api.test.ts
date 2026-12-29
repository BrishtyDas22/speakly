import { afterEach, describe, expect, it, vi } from "vitest";
import { request } from "./courses-api";

const reply = (status: number, body?: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: () => (body === undefined ? Promise.reject(new Error("no body")) : Promise.resolve(body)),
    }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("request", () => {
  it("returns the JSON of a successful call", async () => {
    reply(200, [{ id: "c1" }]);
    await expect(request("GET", "/admin/courses")).resolves.toEqual([{ id: "c1" }]);
  });

  it("returns undefined for a 204 (for example after a delete)", async () => {
    reply(204);
    await expect(request<void>("DELETE", "/admin/courses/c1")).resolves.toBeUndefined();
  });

  it("throws the API's own message when the request is refused", async () => {
    reply(404, { statusCode: 404, message: "Course not found." });
    await expect(request("GET", "/admin/courses/nope")).rejects.toThrow("Course not found.");
  });

  it("joins a list of messages into one", async () => {
    reply(400, { message: ["name must be text.", "lessons must be a list."] });
    await expect(request("POST", "/admin/courses", {})).rejects.toThrow("name must be text. lessons must be a list.");
  });

  it("throws the message of the login part's error format", async () => {
    reply(403, { error: { code: "forbidden", message: "You do not have access to this." } });
    await expect(request("GET", "/admin/courses")).rejects.toThrow("You do not have access to this.");
  });

  it("calls the same-origin /api path and sends the login cookie", async () => {
    reply(200, []);
    await request("GET", "/admin/courses");
    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/courses",
      expect.objectContaining({ method: "GET", credentials: "same-origin" }) as unknown,
    );
  });

  it("falls back to a friendly message when the error has no body", async () => {
    reply(500);
    await expect(request("GET", "/admin/courses")).rejects.toThrow("Something went wrong. Please try again.");
  });

  it("says so when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(request("GET", "/admin/courses")).rejects.toThrow("Couldn't reach the server");
  });

  it("sends the body as JSON and passes keepalive on", async () => {
    reply(200, {});
    await request("POST", "/x", { a: 1 }, true);
    expect(fetch).toHaveBeenCalledWith(
      "/api/x",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        body: '{"a":1}',
        headers: { "Content-Type": "application/json" },
      }) as unknown,
    );
  });
});

describe("admin AI builder", () => {
  it("with the real API on, sends the message and the draft on screen to the AI draft route", async () => {
    vi.stubEnv("NEXT_PUBLIC_COURSES_API", "real");
    vi.resetModules();
    const { courseAdminApi } = await import("./courses-api");
    reply(200, { reply: "Done.", draft: null });
    await expect(courseAdminApi.aiBuild("add a lesson", null)).resolves.toEqual({ reply: "Done.", draft: null });
    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/courses/ai/draft",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ prompt: "add a lesson", draft: null }),
      }) as unknown,
    );
  });
});
