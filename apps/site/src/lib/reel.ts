/**
 * Plays clips one after another under one turn of the page's player: every card in view when the
 * section arrives, or the one clip a visitor asks for. Each clip rests on its last frame.
 *
 * Pure: the clips keep their own time, and it is told which of them are in view.
 */
import type { Sequence } from './sequence';

export interface Clip {
  name: string;
  /** Seconds. */
  length: number;
  load(): Promise<void>;
  ready(): boolean;
  failed(): boolean;
  run(on: boolean): void;
  /** Seconds, and `Infinity` once it has ended or cannot play. */
  now(): number;
  /** Draws it at a time. At 0 its still shows. */
  seek(time: number): void;
  /** Stops it and goes back to its still. */
  rest(): void;
}

interface Surroundings<T> {
  /** The card at the front of the rail, if it holds a clip. */
  front(): T | undefined;
  /** The clips whose cards are in view across the rail, from the left. The player has judged its height on the screen. */
  across(): T[];
  /** Whether enough of the rail is still on the screen to go on to the next. */
  stays(): boolean;
  /** The tab is hidden, so a stop is only a wait. */
  hidden(): boolean;
  /** Called with the clip that is moving, or null. */
  onChange(clip: T | null): void;
  /** Seconds. */
  time(): number;
}

/** Between one clip's last frame and the next clip's start, in seconds. */
export const PAUSE = 0.48;
/** How long the run waits for a clip that is still loading. */
const PATIENCE = 3;

export function createReel<T extends Clip>(clips: readonly T[], { front, across, stays, hidden, onChange, time }: Surroundings<T>) {
  let line: T[] = [];
  let at = 0;
  /** How long the clips before this one ran, so a new clip's first frame is not the run's start. */
  let before = 0;
  let running = false;
  /** When the clip at `at` ended, while the next one has not started. */
  let ended: number | null = null;
  let told: T | null = null;

  const moving = () => running && ended === null ? line[at] ?? null : null;
  const tell = () => {
    const now = moving();
    if (now !== told) onChange(told = now);
  };
  /** What is playing plays out, and nothing follows it. */
  const finish = () => { line.length = Math.min(line.length, at + 1); };
  const start = () => {
    ended = null;
    line[at].load();
    line[at].run(true);
    line[at + 1]?.load();
  };
  const begin = (clips: T[]) => {
    line = clips;
    at = before = 0;
    ended = null;
  };

  const sequence = {
    /** Its clock says when it is over. */
    length: Infinity,
    name: () => line[at]?.name ?? '',
    prepare: () => front()?.load(),
    ready: () => (line[0] ?? front())?.ready() ?? false,
    clock: {
      run(on: boolean) {
        running = on;
        if (!on) {
          line[at]?.run(false);
          // Something else has the turn, or the visitor stopped it: the run does not pick up again.
          if (!hidden()) finish();
        } else {
          if (!line.length) begin(across());
          if (!line.length) begin([front()!]);
          if (ended === null) start();
          else ended = time();
        }
        tell();
      },
      now() {
        const now = line[at].now();
        if (now < Infinity) return before + now;
        const next = line[at + 1];
        if (!next) return Infinity;
        ended ??= time();
        tell();
        const waited = time() - ended;
        if (waited >= PAUSE) {
          if (next.failed()) line.splice(at + 1, 1);
          else if (waited > PATIENCE || !stays() || !across().includes(next)) finish();
          else if (next.ready()) {
            before += line[at].length;
            at++;
            start();
            tell();
            return before;
          }
        }
        return before + line[at].length;
      },
    },
    seek(now: number) {
      if (line[at]) line[at].seek(Math.min(now - before, line[at].length));
      else if (now <= 0) clips.forEach(clip => clip.seek(0));
    },
    rest() {
      begin([]);
      clips.forEach(clip => clip.rest());
      tell();
    },
  } satisfies Sequence & { prepare(): unknown };

  return {
    sequence,
    /** Whether this clip is moving now. */
    plays: (clip: T) => moving() === clip,
    finish,
    /** Puts one clip on in place of the run. The player still has to start it. Those that have ended keep their last frame. */
    cue(clip: T) {
      for (const each of clips) if (each !== clip && each.now() < Infinity) each.rest();
      begin([clip]);
    },
  };
}
