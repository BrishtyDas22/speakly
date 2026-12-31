import { describe, expect, it } from "vitest";
import { extensionOf, fileSlug } from "./download-audio";

describe("extensionOf", () => {
  it("reads the type without its codec", () => {
    expect(extensionOf("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionOf("audio/mp4")).toBe("m4a");
    expect(extensionOf("audio/wav")).toBe("wav");
  });

  it("falls back to webm, the browser's recording format", () => {
    expect(extensionOf("")).toBe("webm");
    expect(extensionOf("application/octet-stream")).toBe("webm");
  });
});

describe("fileSlug", () => {
  it("keeps letters and numbers only", () => {
    expect(fileSlug("Talk about your hometown!")).toBe("talk-about-your-hometown");
    expect(fileSlug("  Q&A: day 2 ")).toBe("q-a-day-2");
  });

  it("never returns an empty name", () => {
    expect(fileSlug("???")).toBe("recording");
  });
});
