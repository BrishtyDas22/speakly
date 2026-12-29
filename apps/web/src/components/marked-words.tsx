import type { DiffWord } from "@/lib/word-diff";

/** A sentence with its changed words marked: struck through when removed, highlighted when new. */
export function MarkedWords({ words, kind }: { words: DiffWord[]; kind: "removed" | "added" }) {
  const mark =
    kind === "removed"
      ? "rounded bg-rose-50 px-0.5 text-rose-600 line-through decoration-rose-300"
      : "rounded bg-brand-100 px-0.5 font-semibold text-brand-800";
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className={w.changed ? mark : undefined}>{w.text}</span>{" "}
        </span>
      ))}
    </>
  );
}
