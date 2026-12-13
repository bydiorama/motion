import { reduced, swapText } from './motion';
import { createDirector, type Place, type Sequence } from './sequence';

/** Plays the page's sequences: one at a time, as their stages reach the screen. */
export interface StageSequence extends Sequence {
  stage: HTMLElement;
  /** What moves, when that is several things side by side: they count as one. The stage unless given. */
  parts?: readonly HTMLElement[];
  /** Where its controls are. Using one hands the stage to the visitor. The stage itself unless given, and nowhere if null. */
  controls?: HTMLElement | null;
  /** What has to leave the screen before it plays again. The stage's chapter unless given. */
  scope?: HTMLElement;
  /** Load ahead of the stage, allowing for the long gaps between stacked phone panels. */
  prepare?(): void | Promise<void>;
  /** The page widths it applies to. */
  when?: MediaQueryList;
}

const CONTROL = 'a, button, input, label, select, textarea';

export function createPlayer(sequences: readonly StageSequence[]) {
  const idle = document.querySelector<HTMLElement>('[data-dock-idle]');
  const named = document.querySelector<HTMLElement>('[data-dock-playing]');
  const director = createDirector(sequences, name => {
    if (!idle || !named) return;
    idle.hidden = name !== null;
    named.hidden = name === null;
    if (name === null) return;
    // A command runs; a move or a film plays.
    named.firstElementChild!.textContent = name.startsWith('motion ') ? 'running' : 'playing';
    swapText(named.lastElementChild!, name);
  });
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const prepared = new Set<StageSequence>();
  let boxes: { stage: [number, number]; scope: [number, number] }[] = [];
  let clear = 0;
  let frame = 0;
  let looking = 0;
  let last = 0;

  /** Where everything is in the page, so a scroll frame reads no layout. */
  const measure = () => {
    const box = (element: HTMLElement): [number, number] => {
      const { top, bottom } = element.getBoundingClientRect();
      return [top + scrollY, bottom + scrollY];
    };
    const around = (elements: readonly HTMLElement[]): [number, number] => {
      const all = elements.map(box);
      return [Math.min(...all.map(([top]) => top)), Math.max(...all.map(([, bottom]) => bottom))];
    };
    clear = innerHeight - (dock?.offsetHeight ?? 0);
    boxes = sequences.map(({ stage, parts = [stage], scope }) => ({ stage: around(parts), scope: box(scope ?? stage.closest<HTMLElement>('.chapter') ?? stage) }));
    look();
  };
  const look = () => {
    const view = innerHeight;
    const edges = ([top, bottom]: [number, number]) => ({ top: top - scrollY, bottom: bottom - scrollY });
    const places = boxes.map(({ stage, scope }, i): Place => ({ stage: edges(stage), scope: edges(scope), off: sequences[i].when?.matches === false }));
    if (!reduced.matches) places.forEach(({ stage, off }, i) => {
      const sequence = sequences[i];
      if (off || prepared.has(sequence) || stage.top > view + Math.max(1080, view * 1.5) || stage.bottom < -view * 1.5) return;
      prepared.add(sequence);
      Promise.resolve(sequence.prepare?.()).then(lookSoon, () => {});
    });
    director.place({ places, screen: view, view: clear, reduced: reduced.matches });
    if (director.playing && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };
  const step = (now: number) => {
    frame = 0;
    director.advance((now - last) / 1000);
    last = now;
    if (director.playing) frame = requestAnimationFrame(step);
    else look();
  };
  const lookSoon = () => {
    if (!looking) looking = requestAnimationFrame(() => { looking = 0; look(); });
  };

  sequences.forEach(({ stage, controls = stage }, i) => {
    const take = (event: Event) => {
      // A choice made at rest counts too: a later visit must not change it back.
      if (event.target instanceof Element && event.target.closest(CONTROL) && (director.phase(i) !== 'rest' || event.type === 'input')) {
        director.take(i);
        lookSoon();
      }
    };
    if (controls && !sequences[i].manual) for (const type of ['pointerdown', 'focusin', 'input']) controls.addEventListener(type, take);
  });
  addEventListener('scroll', lookSoon, { passive: true });
  addEventListener('resize', measure, { passive: true });
  document.addEventListener('visibilitychange', () => director.hold(document.hidden));
  // On the next frame: drawing a stage inside the callback could resize what it observes.
  new ResizeObserver(() => requestAnimationFrame(measure)).observe(document.querySelector('main')!);
  reduced.addEventListener('change', look);
  measure();

  return {
    /** Looks again after something has loaded. */
    look: lookSoon,
    /** Plays one now because the visitor asked, from its start unless it is to go on from its frame. */
    ask(sequence: StageSequence, how?: { goOn: boolean }) {
      director.ask(sequences.indexOf(sequence), how);
      look();
    },
    /** Stops one on its frame because the visitor asked. */
    stop(sequence: StageSequence) {
      director.stop(sequences.indexOf(sequence));
      look();
    },
    /** Puts one back to rest, because something else takes its place. */
    drop: (sequence: StageSequence) => director.drop(sequences.indexOf(sequence)),
  };
}
export type Player = ReturnType<typeof createPlayer>;
