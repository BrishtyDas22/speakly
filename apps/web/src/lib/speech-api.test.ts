import { afterEach, describe, expect, it, vi } from "vitest";
import type { Recording, Report } from "./types";
import { retryToApi, SpeechSessionFailed, submitToApi } from "./speech-api";

const recording: Recording = { url: "blob:rec", durationSec: 61.4 };
const report = { id: "r1", topic: "Your hometown", ielts: 6.5 } as unknown as Report;

const json = (status: number, body: unknown) => ({ ok: status < 300, status, json: () => Promise.resolve(body) });

/** The first call reads the recording; the others are the API. */
function stubFetch(...apiAnswers: ReturnType<typeof json>[]) {
  const api = vi.fn();
  for (const a of apiAnswers) api.mockResolvedValueOnce(a);
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    url === "blob:rec" ? Promise.resolve({ blob: () => Promise.resolve(new Blob(["x"])) }) : api(url, init),
  );
  return api;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("submitToApi", () => {
  it("uploads the recording, waits and returns the report with the local audio", async () => {
    vi.useFakeTimers();
    const api = stubFetch(
      json(202, { id: "s1", status: "queued" }),
      json(200, { id: "s1", status: "processing" }),
      json(200, { id: "s1", status: "done", report }),
    );

    const promise = submitToApi({ speechTopicId: "hometown", recording });
    await vi.advanceTimersByTimeAsync(5000);
    const result = await promise;

    const [url, init] = api.mock.calls[0];
    expect(url).toBe("/api/speech/sessions"); // no learner id: the API knows who is logged in
    expect((init as RequestInit).credentials).toBe("include");
    const form = (init as RequestInit).body as FormData;
    expect(form.get("speechTopicId")).toBe("hometown");
    expect(form.get("durationSec")).toBe("61");
    expect(result).toMatchObject({ id: "r1", ielts: 6.5, audio: { url: "blob:rec", durationSec: 61.4 } });
  });

  it("throws the reason when the analysis fails", async () => {
    stubFetch(
      json(202, { id: "s1", status: "failed", errorMessage: "We could not hear any speech in the recording." }),
    );

    await expect(submitToApi({ speechTopicId: "hometown", recording })).rejects.toThrow("We could not hear any speech");
  });

  it("tells which session failed, so it can be retried", async () => {
    stubFetch(json(202, { id: "s1", status: "failed", errorMessage: "The AI service is not available." }));

    const error = await submitToApi({ speechTopicId: "hometown", recording }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SpeechSessionFailed);
    expect(error).toMatchObject({ sessionId: "s1", message: "The AI service is not available." });
  });

  it("throws the API's own message when the upload is refused", async () => {
    stubFetch(json(400, { message: "The recording must be between 30 and 600 seconds long." }));

    await expect(submitToApi({ speechTopicId: "hometown", recording })).rejects.toThrow("between 30");
  });

  it("asks to log in again when the login has ended", async () => {
    stubFetch(json(401, { error: { code: "not_logged_in", message: "Please log in." } }));

    await expect(submitToApi({ speechTopicId: "hometown", recording })).rejects.toThrow("log in again");
  });

  it("shows the message of the login part's error shape", async () => {
    stubFetch(json(403, { error: { code: "forbidden", message: "Not allowed here." } }));

    await expect(submitToApi({ speechTopicId: "hometown", recording })).rejects.toThrow("Not allowed here.");
  });

  it("asks for a recording first when there is none", async () => {
    await expect(submitToApi({ speechTopicId: "hometown", recording: { url: null, durationSec: 40 } })).rejects.toThrow(
      "no audio",
    );
  });
});

describe("retryToApi", () => {
  it("retries the saved session without a new upload and returns the report", async () => {
    vi.useFakeTimers();
    const api = stubFetch(json(200, { id: "s1", status: "queued" }), json(200, { id: "s1", status: "done", report }));

    const promise = retryToApi({ sessionId: "s1", recording });
    await vi.advanceTimersByTimeAsync(5000);
    const result = await promise;

    const [url, init] = api.mock.calls[0];
    expect(url).toBe("/api/speech/sessions/s1/retry");
    expect((init as RequestInit).method).toBe("POST");
    expect((init as RequestInit).body).toBeUndefined(); // the API already has the audio
    expect(result).toMatchObject({ id: "r1", audio: { url: "blob:rec" } });
  });

  it("fails with the same session id when the retry fails too", async () => {
    stubFetch(json(200, { id: "s1", status: "failed", errorMessage: "We could not hear any speech." }));

    await expect(retryToApi({ sessionId: "s1", recording })).rejects.toMatchObject({
      sessionId: "s1",
    });
  });

  it("shows the API's message when the session cannot be retried", async () => {
    stubFetch(json(409, { message: "Only a failed session can be retried." }));

    await expect(retryToApi({ sessionId: "s1", recording })).rejects.toThrow("Only a failed session");
  });
});
