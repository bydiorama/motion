import { clamp } from './position.ts';

/**
 * The page opening is its own short sequence, drawn from its time alone and scrubbed by scroll.
 * It is not the separate hero cut and says nothing about that film's length. Chapter starts keep
 * the proportions of the approved ruler.
 */
export const OPENING_SECONDS = 10;
/** The approved rest frame: the playhead is already a little way into the drifting gradient. */
export const REST_SECONDS = 1.28;

export const chapters = [
  { id: 'open', scene: 'texture/gradient-drift', start: 0 },
  { id: 'blocks', scene: 'type/block-reveal', start: 1.714 },
  { id: 'numbers', scene: 'fx/counter-roll', start: 3.143 },
  { id: 'shapes', scene: 'fx/shape-morph', start: 4.786 },
  { id: 'ui', scene: 'scene/zoomed-ui', start: 6.571 },
  { id: 'end', scene: 'scene/end-card', start: 8.286 },
] as const;

/** The share of the pin at which the film ends and the slant wipe brings in the end card. */
export const HANDOVER = 0.78;

/** Progress through a chapter, 0 at its start and 1 at the next one. */
export function chapterProgress(index: number, time: number) {
  const start = chapters[index].start;
  const end = chapters[index + 1]?.start ?? OPENING_SECONDS;
  return clamp((time - start) / (end - start));
}

/** Film time for a pin progress: the rest frame at the top, the last frame at the hand-over. */
export function openingTime(progress: number) {
  return REST_SECONDS + (OPENING_SECONDS - REST_SECONDS) * clamp(progress / HANDOVER);
}

/** `mm:ss.cc`, as on the approved chip. */
export function timecode(seconds: number) {
  const total = Math.round(Math.max(0, seconds) * 100);
  const pad = (value: number) => String(value).padStart(2, '0');
  return pad(Math.floor(total / 6000)) + ':' + pad(Math.floor(total / 100) % 60) + '.' + pad(total % 100);
}

/**
 * How long the stage stays pinned, and how far the next chapter rides up under it so the end
 * frame closes on that chapter's rule. A phone pins for one stage: the end card is screen two.
 */
export function pinPlan(viewport: number, stage: number, endFrame: number, compact: boolean) {
  return {
    run: Math.round(compact ? stage : viewport * 1.6),
    overlap: Math.max(0, Math.round(stage - endFrame)),
  };
}
