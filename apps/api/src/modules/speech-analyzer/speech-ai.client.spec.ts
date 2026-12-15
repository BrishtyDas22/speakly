import { SpeechAiClient, SpeechAiError } from "./speech-ai.client";

const request = { audio: Buffer.from("a"), filename: "s1.webm", topic: "T", description: "d", questions: ["Q?"] };
const analysis = {
  ielts: 6.5, toefl: 4, level: "B2", criteria: {}, skills: {}, toeflDetail: {}, cefrDetail: {}, fixes: {},
  feedback: [], timedWords: [],
}; // prettier-ignore

const answer = (status: number, body: unknown = {}) =>
  jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => jest.restoreAllMocks());

it("sends the recording and the topic and returns the analysis", async () => {
  const fetchMock = answer(200, analysis);

  await expect(new SpeechAiClient().analyze(request)).resolves.toMatchObject({ ielts: 6.5, level: "B2" });

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("http://localhost:8000/speech/analyze");
  const form = (init as RequestInit).body as FormData;
  expect(form.get("topic")).toBe("T");
  expect(form.get("questions")).toBe('["Q?"]');
  expect(form.get("file")).toBeInstanceOf(Blob);
});

it.each([
  [422, "NO_SPEECH"],
  [503, "AI_UNAVAILABLE"],
  [500, "AI_ERROR"],
])("turns HTTP %i into %s", async (status, code) => {
  answer(status);

  await expect(new SpeechAiClient().analyze(request)).rejects.toMatchObject({ code });
});

it("says AI_ERROR when the answer has the wrong shape", async () => {
  answer(200, { ielts: "high" });

  await expect(new SpeechAiClient().analyze(request)).rejects.toMatchObject({ code: "AI_ERROR" });
});

it("says AI_UNAVAILABLE when the service cannot be reached", async () => {
  jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("fetch failed"));

  await expect(new SpeechAiClient().analyze(request)).rejects.toBeInstanceOf(SpeechAiError);
  await expect(new SpeechAiClient().analyze(request)).rejects.toMatchObject({ code: "AI_UNAVAILABLE" });
});

it("says TIMEOUT when the service takes too long", async () => {
  const timeout = new Error("slow");
  timeout.name = "TimeoutError";
  jest.spyOn(global, "fetch").mockRejectedValue(timeout);

  await expect(new SpeechAiClient().analyze(request)).rejects.toMatchObject({ code: "TIMEOUT" });
});
