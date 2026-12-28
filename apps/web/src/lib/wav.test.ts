import { describe, expect, it } from "vitest";
import { encodeWav } from "./wav";

describe("encodeWav", () => {
  it("writes a 16 kHz mono header and clips loud samples", () => {
    const view = new DataView(encodeWav(new Float32Array([0, 2, -2])));
    expect(view.byteLength).toBe(50);
    expect(String.fromCharCode(...new Uint8Array(view.buffer, 0, 4))).toBe("RIFF");
    expect(view.getUint32(24, true)).toBe(16000);
    expect([view.getInt16(46, true), view.getInt16(48, true)]).toEqual([32767, -32767]);
  });
});
