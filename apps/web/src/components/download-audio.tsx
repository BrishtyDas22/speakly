"use client";

import { useState } from "react";
import { LuDownload } from "react-icons/lu";

const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

/** "audio/webm;codecs=opus" -> "webm". */
export function extensionOf(type: string): string {
  return EXTENSIONS[type.split(";")[0].trim().toLowerCase()] ?? "webm";
}

/** "Talk about your hometown!" -> "talk-about-your-hometown". */
export function fileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "recording"
  );
}

/** Saves the recording as a file, so the learner can check it somewhere else. */
export function DownloadAudio({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);

  const download = async () => {
    setFailed(false);
    try {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${name}.${extensionOf(blob.type)}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setFailed(true); // a browser-only recording is gone after a page reload
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void download()}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-ink-soft ring-1 ring-ink/10 hover:bg-canvas"
      >
        <LuDownload className="size-3.5" /> Download recording
      </button>
      {failed && <span className="text-xs text-rose-700">This recording could not be downloaded.</span>}
    </span>
  );
}
