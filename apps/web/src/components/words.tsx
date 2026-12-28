"use client";

import { createContext, useContext } from "react";

/** True inside a WordArea that can look words up. */
export const CanLookUp = createContext(false);

/** Text whose words can be tapped for how to say them and what they mean. Plain text elsewhere. */
export function Words({ text }: { text: string }) {
  if (!useContext(CanLookUp)) return text;
  return text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/).map((part, i) =>
    i % 2 && part.length <= 30 ? (
      <span
        key={i}
        data-word={part.replaceAll("’", "'")}
        className="cursor-pointer decoration-dotted underline-offset-2 hover:underline"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}
