import { describe, expect, it } from "vitest";
import { parseYouTubeId } from "./youtube-url";

const ID = "03S22a4K18I";

describe("parseYouTubeId", () => {
  it.each([
    ID,
    ` ${ID} `,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&list=PLX&t=42s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc&t=10`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
  ])("reads the ID from %s", (input) => {
    expect(parseYouTubeId(input)).toBe(ID);
  });

  it.each([
    "",
    "hello",
    "03S22a4K18",
    "https://www.youtube.com/",
    "https://www.youtube.com/playlist?list=PLXY4dzdDbhTs",
    "https://www.youtube.com/@voalearningenglish",
    `https://vimeo.com/${ID}`,
    `https://example.com/watch?v=${ID}`,
  ])("rejects %s", (input) => {
    expect(parseYouTubeId(input)).toBeNull();
  });
});
