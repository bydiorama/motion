/**
 * Decides which of the page's sequences plays, and when. A sequence belongs to a stage. Its last
 * frame is the stage at rest, so a stage that never plays is simply finished.
 *
 * Pure: it is told where the stages are and how much time has passed, and it calls `seek`.
 */

/** Top and bottom edges, in px from the top of the screen. */
export interface Edges { top: number; bottom: number }
export interface Place {
  stage: Edges;
  /** What has to leave the screen before the sequence can play again: the stage's section or row. */
  scope: Edges;
  /** The sequence does not apply at this page width. */
  off?: boolean;
}

export interface Sequence {
  /** Seconds. */
  length: number;
  /** Draws the stage at a time. `seek(length)` is the resting frame. */
  seek(time: number): void;
  /** What the dock reads while it plays, such as the library's name for the move on screen. */
  name: string | ((time: number) => string);
  /** False while what it needs is still loading. The stage stays at rest until it is true. */
  ready?(): boolean;
  /** Only ever plays when the visitor asks for it. */
  manual?: boolean;
  /** For media that keeps its own time: started and stopped here, and read instead of counted. */
  clock?: { run(on: boolean): void; now(): number };
}

export type Phase = 'rest' | 'armed' | 'playing' | 'paused' | 'done';
interface Item { sequence: Sequence; phase: Phase; time: number; used: boolean; asked: boolean; taken: boolean }
export interface Moment { places: readonly Place[]; view: number; reduced: boolean }

/** How much of a stage has to show before it starts: a third of it, or of the screen if it is taller. */
const START = 1 / 3;
/** A long gap between frames, such as a hidden tab, counts as one slow frame. */
const LONGEST_FRAME = 0.064;

const showing = ({ top, bottom }: Edges, view: number) => Math.max(0, Math.min(bottom, view) - Math.max(top, 0));
const offMiddle = ({ top, bottom }: Edges, view: number) => Math.abs((top + bottom) / 2 - view / 2);

export function createDirector(sequences: readonly Sequence[], onName: (name: string | null) => void = () => {}) {
  const items: Item[] = sequences.map(sequence => ({ sequence, phase: 'rest', time: sequence.length, used: false, asked: false, taken: false }));
  let playing: Item | null = null;
  let named: string | null = null;

  const draw = (item: Item, time: number) => {
    item.time = time;
    item.sequence.seek(time);
  };
  const tell = (name: string | null) => {
    if (name === named) return;
    named = name;
    onName(name);
  };
  const halt = (item: Item, phase: Phase) => {
    if (item.phase === 'playing') item.sequence.clock?.run(false);
    item.phase = phase;
    item.asked = false;
    if (playing === item) playing = null;
  };
  const settle = (item: Item, phase: Phase = 'done') => {
    const moving = item.phase !== 'rest' && item.phase !== 'done';
    halt(item, phase);
    if (moving) draw(item, item.sequence.length);
  };
  const run = (item: Item) => {
    if (playing === item) return;
    if (playing) halt(playing, 'paused');
    playing = item;
    item.phase = 'playing';
    item.used = true;
    item.sequence.clock?.run(true);
  };

  return {
    phase: (index: number) => items[index].phase,
    get playing() { return playing !== null; },

    /** Arms, starts, pauses and settles for where the page is now. */
    place({ places, view, reduced }: Moment) {
      items.forEach((item, i) => {
        const { stage, scope, off } = places[i];
        const { sequence } = item;
        const gone = showing(stage, view) === 0;
        if (showing(scope, view) === 0) item.used = false;
        // Reduced motion is the resting frame, at once. Only what the visitor asks for still plays.
        if (off || (reduced && !item.asked)) return settle(item, 'rest');
        if (!gone) return;
        if (item.asked || item.taken || item.used || reduced || sequence.manual) return settle(item, 'rest');
        if (item.phase === 'armed') return;
        settle(item, 'rest');
        if (sequence.ready?.() === false) return;
        item.phase = 'armed';
        draw(item, 0);
      });

      // One at a time: what the visitor asked for, then whichever is nearest the middle.
      let next: Item | null = null;
      let best = Infinity;
      items.forEach((item, i) => {
        const { stage } = places[i];
        const share = showing(stage, view) / Math.min(stage.bottom - stage.top || 1, view);
        if (item.phase === 'playing' || item.phase === 'paused' || (item.phase === 'armed' && share >= START)) {
          const distance = item.asked ? -1 : offMiddle(stage, view);
          if (distance < best) [next, best] = [item, distance];
        }
      });
      if (next) run(next);
      if (!playing) tell(null);
    },

    /** Moves the one that is playing on by `elapsed` seconds. */
    advance(elapsed: number) {
      const item = playing;
      if (!item) return;
      const { length, clock, name } = item.sequence;
      const time = Math.min(length, clock ? clock.now() : item.time + Math.min(elapsed, LONGEST_FRAME));
      draw(item, time);
      if (time >= length) {
        halt(item, 'done');
        tell(null);
      } else tell(typeof name === 'string' ? name : name(time));
    },

    /** Holds the one that is playing while the tab is hidden. */
    hold(on: boolean) { playing?.sequence.clock?.run(!on); },

    /** The visitor used a control in the stage: it settles at once, and is theirs from now on. */
    take(index: number) {
      const item = items[index];
      item.taken = true;
      settle(item, item.phase === 'rest' ? 'rest' : 'done');
      if (!playing) tell(null);
    },

    /** The visitor asked for this one: it plays from the start, ahead of the others. */
    ask(index: number) {
      const item = items[index];
      if (item.sequence.ready?.() === false) return false;
      halt(item, 'paused');
      draw(item, 0);
      item.asked = true;
      run(item);
      return true;
    },
  };
}
export type Director = ReturnType<typeof createDirector>;
