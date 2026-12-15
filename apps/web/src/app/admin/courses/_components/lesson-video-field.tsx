"use client";

import { useState } from "react";
import { LuCirclePlay, LuExternalLink, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import { Button } from "@/components/ui/primitives";
import type { LessonVideo } from "@/lib/types";
import { parseYouTubeId, shortLink } from "./youtube-url";

/**
 * Lets the admin add, change or remove the YouTube video of one lesson.
 * `lessonTitle` is used as the video title when the admin leaves it empty.
 */
export function LessonVideoField({
  video,
  lessonTitle,
  onChange,
}: {
  video: LessonVideo | undefined;
  lessonTitle: string;
  onChange: (video: LessonVideo | undefined) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const open = () => {
    setLink(video ? `https://${shortLink(video.youtubeId)}` : "");
    setTitle(video?.title ?? "");
    setError(null);
    setEditing(true);
  };

  const save = () => {
    const id = parseYouTubeId(link);
    if (!id) {
      setError("Paste a YouTube video link, e.g. https://youtu.be/03S22a4K18I");
      return;
    }
    onChange({ youtubeId: id, title: title.trim() || lessonTitle.trim() || "Lesson video" });
    setEditing(false);
  };

  if (editing)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-2 rounded-xl bg-brand-50/60 p-3"
      >
        <label className="block text-xs font-semibold text-ink-soft">
          YouTube link
          <input
            autoFocus
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setError(null);
            }}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={!!error}
            className="mt-1 w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-normal focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
        </label>
        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {error}
          </p>
        )}
        <label className="block text-xs font-semibold text-ink-soft">
          Video title <span className="font-normal text-ink-faint">(shown to learners)</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lessonTitle || "Lesson video"}
            className="mt-1 w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-normal focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" size="sm">
            Save video
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );

  if (!video)
    return (
      <button
        type="button"
        onClick={open}
        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
      >
        <LuPlus className="size-3" /> Video
      </button>
    );

  return (
    <div className="flex items-center gap-2 rounded-xl bg-brand-50/60 px-3 py-2">
      <LuCirclePlay className="size-4 shrink-0 text-brand-600" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{video.title}</div>
        <a
          href={`https://${shortLink(video.youtubeId)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-brand-700"
        >
          {shortLink(video.youtubeId)} <LuExternalLink className="size-3" />
        </a>
      </div>
      <button
        type="button"
        onClick={open}
        className="rounded-full p-1.5 text-ink-faint hover:bg-white hover:text-brand-700"
        aria-label="Change video"
      >
        <LuPencil className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onChange(undefined)}
        className="rounded-full p-1.5 text-ink-faint hover:bg-rose-50 hover:text-rose-600"
        aria-label="Remove video"
      >
        <LuTrash2 className="size-3.5" />
      </button>
    </div>
  );
}
