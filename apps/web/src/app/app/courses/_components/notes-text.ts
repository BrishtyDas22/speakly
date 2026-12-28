/** Splits a lesson's written notes into paragraphs. A blank line starts a new paragraph. */
export function noteParagraphs(notes: string | undefined): string[] {
  if (!notes) return [];
  return notes
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
