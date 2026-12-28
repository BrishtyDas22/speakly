import { SpeechAssessmentController } from "./speech-assessment.module";
import { SpeechAssessmentService } from "./speech-assessment.service";

describe("speech assessment", () => {
  it("lets only a signed-in learner send a recording", () => {
    expect(Reflect.getMetadata("auth:role", SpeechAssessmentController)).toBe("user");
  });

  it("refuses a file that is not a WAV", async () => {
    await expect(new SpeechAssessmentService().assess(Buffer.from("not audio"), "Topic", [])).rejects.toThrow("WAV");
  });

  it("refuses a recording over two minutes", async () => {
    const wav = Buffer.alloc(44 + 16000 * 2 * 121);
    wav.write("RIFF", 0, "ascii");
    await expect(new SpeechAssessmentService().assess(wav, "Topic", [])).rejects.toThrow("under 120 seconds");
  });
});
