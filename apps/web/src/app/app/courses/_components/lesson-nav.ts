/**
 * "Skip to next lesson": opens the next lesson and closes this one.
 * `open` holds the indexes of the lessons that are open. The last lesson has no next one, so nothing changes.
 */
export function skipToNextLesson(open: ReadonlySet<number>, current: number, lessonCount: number): Set<number> {
  const next = new Set(open);
  if (current + 1 >= lessonCount) return next;
  next.delete(current);
  next.add(current + 1);
  return next;
}
