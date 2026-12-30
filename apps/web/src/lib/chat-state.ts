import type { RoleplayChat } from "./types";

/** No main question answered yet, so there is nothing to give feedback on. */
export const nothingAnswered = (c: RoleplayChat): boolean => c.answeredCount === 0 && !c.phase && !c.autoEnd;

/**
 * Brings the browser's copy of a chat in line with the server's session.
 * `abandon` means the learner ended it but the server was never told, so it must be told now.
 */
export function reconcile(c: RoleplayChat, sessionStatus: string): { ended: boolean; abandon: boolean } {
  const active = sessionStatus === "active";
  // an unanswered chat stays open for as long as the server will still take answers for it
  if (nothingAnswered(c)) return { ended: !active, abandon: false };
  if (c.ended) return { ended: true, abandon: active };
  // closed by the server, e.g. because another chat was started
  return { ended: !active && !c.phase, abandon: false };
}
