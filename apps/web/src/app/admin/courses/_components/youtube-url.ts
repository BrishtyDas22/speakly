// Turns what an admin pastes (a YouTube link or a bare video ID) into the 11-character video ID.

const ID = /^[A-Za-z0-9_-]{11}$/;

/** Returns the video ID, or null if the text is not a YouTube video link or ID. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);

  let id: string | null = null;
  if (host === "youtu.be") id = parts[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(parts[0])) id = parts[1] ?? null;
  }
  return id && ID.test(id) ? id : null;
}

/** Short link shown to the admin, e.g. youtu.be/03S22a4K18I */
export const shortLink = (id: string) => `youtu.be/${id}`;
