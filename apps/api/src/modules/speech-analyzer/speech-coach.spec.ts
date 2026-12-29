import { SpeechAnalyzerController } from "./speech-analyzer.controller";
import { SpeechAnalyzerService } from "./speech-analyzer.service";

const controller = new SpeechAnalyzerController(new SpeechAnalyzerService());
const body = { transcript: "I like tea.", questions: ["What do you like?"], level: "B1", details: {} };
const jobId = "a".repeat(32);

const stubFetch = (impl: () => Promise<Response>) => jest.spyOn(globalThis, "fetch").mockImplementation(impl);
afterEach(() => jest.restoreAllMocks());

describe("speech coach", () => {
  it("forwards only the known fields to the AI service", async () => {
    const spy = stubFetch(() => Promise.resolve(Response.json({ jobId })));
    await expect(controller.coach({ ...body, extra: "no" })).resolves.toEqual({ jobId });
    expect(spy.mock.calls[0][0]).toMatch(/\/speech\/coach$/);
    expect(JSON.parse(spy.mock.calls[0][1]?.body as string)).toEqual(body);
  });

  it("rejects a missing transcript, missing questions and a bad job id", () => {
    expect(() => controller.coach({ ...body, transcript: " " })).toThrow();
    expect(() => controller.coach({ ...body, questions: [] })).toThrow();
    expect(() => controller.coachStatus("../health")).toThrow();
  });

  it("gives a clear error when the AI service is off or forgot the job", async () => {
    stubFetch(() => Promise.reject(new TypeError("fetch failed")));
    await expect(controller.coachStatus(jobId)).rejects.toMatchObject({ status: 502 });
    stubFetch(() => Promise.resolve(Response.json({ detail: "x" }, { status: 404 })));
    await expect(controller.coachStatus(jobId)).rejects.toMatchObject({ status: 404 });
    // An AI service without the route is a different problem, not a lost job.
    stubFetch(() => Promise.resolve(Response.json({ detail: "Not Found" }, { status: 404 })));
    await expect(controller.coach(body)).rejects.toMatchObject({ response: { error: { code: "COACH_MISSING" } } });
  });
});
