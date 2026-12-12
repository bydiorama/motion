export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function readingProgress(position: number, start: number, end: number) {
  return end > start ? clamp((position - start) / (end - start)) : 0;
}

/** Find the snap point nearest the current scroll, including a partial swipe. */
export function nearestSnap(offsets: readonly number[], position: number) {
  return offsets.reduce((best, offset, i) => Math.abs(offset - position) < Math.abs(offsets[best] - position) ? i : best, 0);
}

/** Which chapter starts at or before the reader's position? */
export function activeChapter(offsets: readonly number[], position: number) {
  return offsets.reduce((active, offset, i) => offset <= position ? i : active, 0);
}
