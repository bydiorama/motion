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
  /** Seconds. `Infinity` where its own clock says when it is over. */
  length: number;
  /** Draws the stage at a time. `seek(length)` is the resting frame. */
  seek(time: number): void;
  /** What the dock reads while it plays, such as the library's name for the move on screen. */
  name: string | ((time: number) => string);
  /** False while what it needs is still loading. The stage stays at rest until it is true. */
  ready?(): boolean;
  /** Fraction of the action that has to clear the dock, capped by the available height. */
  visible?: number;
  /** Only ever plays when the visitor asks for it. */
  manual?: boolean;
  /** Waiting looks the same as resting, so it may get ready while its stage is on screen. */
  anytime?: boolean;
  /** For media that keeps its own time: started and stopped here, and read instead of counted. */
  clock?: { run(on: boolean): void; now(): number };
  /** Called when its turn is over for good: it left the screen, or something else took its place. */
  rest?(): void;
}

export type Phase = 'rest' | 'armed' | 'playing' | 'paused' | 'done';
interface Item { sequence: Sequence; phase: Phase; time: number; seen: boolean; used: boolean; asked: boolean; taken: boolean }
export interface Moment {
  places: readonly Place[];
  /** The height of the screen. */
  screen: number;
  /** How much of it, from the top, is clear of the dock. */
  view: number;
  reduced: boolean;
}

/** Leave at most the outer padding behind the dock. A very tall stage fills the view. */
const START = .93;
/** A long gap between frames, such as a hidden tab, counts as one slow frame. A frame dated before the start counts as none. */
const LONGEST_FRAME = 0.064;

export const showing = ({ top, bottom }: Edges, view: number) => Math.max(0, Math.min(bottom, view) - Math.max(top, 0));
const offMiddle = ({ top, bottom }: Edges, view: number) => Math.abs((top + bottom) / 2 - view / 2);

export function createDirector(sequences: readonly Sequence[], onName: (name: string | null) => void = () => {}) {
  const items: Item[] = sequences.map(sequence => ({ sequence, phase: 'rest', time: sequence.length, seen: false, used: false, asked: false, taken: false }));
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
    const over = phase === 'rest' && item.phase !== 'rest';
    halt(item, phase);
    if (moving) draw(item, item.sequence.length);
    if (over) item.sequence.rest?.();
  };
  const arm = (item: Item) => {
    if (item.sequence.ready?.() === false) return;
    item.phase = 'armed';
    draw(item, 0);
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
    place({ places, screen, view, reduced }: Moment) {
      items.forEach((item, i) => {
        const { stage, scope, off } = places[i];
        const { sequence } = item;
        const gone = showing(stage, screen) === 0;
        // Reduced motion is the resting frame, at once. Only what the visitor asks for still plays.
        if (off || (reduced && !item.asked)) return settle(item, 'rest');
        if (!gone) {
          item.seen = true;
          if (sequence.anytime && item.phase === 'rest' && !item.used && !item.taken) arm(item);
          return;
        }
        // Scrolled past, played or not: that was this visit's turn.
        if (item.seen) item.used = true;
        item.seen = false;
        if (showing(scope, screen) === 0) item.used = false;
        if (item.asked || item.taken || item.used || reduced || sequence.manual) return settle(item, 'rest');
        if (item.phase === 'armed') return;
        settle(item, 'rest');
        arm(item);
      });

      // One at a time. The one playing keeps its turn while enough of it shows; then it goes to
      // whichever is nearest the middle of those that show enough.
      const enough = (item: Item) => {
        const { stage } = places[items.indexOf(item)];
        // A little hysteresis keeps a small trackpad correction from stopping a move.
        const threshold = (item.sequence.visible ?? START) - (playing === item ? .07 : 0);
        return item.asked || showing(stage, view) >= threshold * Math.min(stage.bottom - stage.top || 1, view);
      };
      if (playing && enough(playing)) return;
      // A stage sliding behind the dock used to keep playing until another was ready.
      if (playing) halt(playing, 'paused');
      let next: Item | null = null;
      let best = Infinity;
      items.forEach((item, i) => {
        if ((item.phase !== 'paused' && item.phase !== 'armed') || !enough(item)) return;
        const distance = offMiddle(places[i].stage, view);
        if (distance < best) [next, best] = [item, distance];
      });
      if (next) run(next);
      if (!playing) tell(null);
    },

    /** Moves the one that is playing on by `elapsed` seconds. */
    advance(elapsed: number) {
      const item = playing;
      if (!item) return;
      const { length, clock, name } = item.sequence;
      const time = Math.min(length, clock ? clock.now() : item.time + Math.max(0, Math.min(elapsed, LONGEST_FRAME)));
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

    /** Something else takes its place: back to rest, and not again this visit. */
    drop(index: number) {
      const item = items[index];
      settle(item, 'rest');
      item.used = true;
      if (!playing) tell(null);
    },

    /** The visitor asked for this one: it plays ahead of the others, from the start unless told to go on. */
    ask(index: number, { goOn = false } = {}) {
      const item = items[index];
      if (item.sequence.ready?.() === false) return false;
      halt(item, 'paused');
      if (!goOn) draw(item, 0);
      item.asked = true;
      run(item);
      return true;
    },

    /** The visitor stopped this one: its frame stays until it leaves the screen, with reduced motion too. */
    stop(index: number) {
      const item = items[index];
      halt(item, 'done');
      item.asked = true;
      if (!playing) tell(null);
    },
  };
}
export type Director = ReturnType<typeof createDirector>;
