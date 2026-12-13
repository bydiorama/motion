import { buildEcho } from './echo';
import { beat, chapters, choices, EDIT, introFilm, OPENING_SECONDS, timecode, type Copies } from './opening';
import { activeChapter, clamp } from './position';
import { reduced } from './motion';

const mobile = matchMedia('(max-width: 800px)');
const blend = (from: number, to: number, k: number) => from + (to - from) * k;

function fade(node: HTMLElement, amount: number, y = 0) {
  node.style.visibility = amount ? '' : 'hidden';
  node.style.opacity = String(amount);
  node.style.transform = y ? `translateY(${y}px)` : '';
}

/** Everything on the stage is a function of one time, including the trip back from Edit.
 * Only the preview has its own clock, and only after an explicit user action. */
export function createIntro(stage: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => stage.querySelector<T>(selector)!;
  const opening = get('.intro-scene');
  const story = get('.intro-story');
  const brief = get('.intro-brief');
  const subject = get('.intro-subject');
  const file = get('.intro-file');
  const copy = get('.intro-copy');
  const screen = get('.intro-screen');
  const matte = get('.intro-matte');
  const editor = get('.intro-editor');
  const word = get('.intro-word');
  const link = get<HTMLAnchorElement>('[data-film-source]');
  const count = get('[data-count]');
  const fields = [...stage.querySelectorAll<HTMLElement>('.intro-field picture')];
  const timeline = get('.intro-timeline');
  const range = get<HTMLInputElement>('input');
  const code = get('[data-timecode]');
  const scene = get('[data-scene-name]');
  const labels = [...timeline.querySelectorAll('li')];
  const starts = chapters.map(({ start }) => start);
  const play = get<HTMLButtonElement>('.intro-play');
  const pause = get<HTMLButtonElement>('.intro-pause');
  const cue = get('.intro-cue');
  const skip = get<HTMLAnchorElement>('[data-intro-end-link]');
  const first = get('h1');
  const last = get('h2');
  const buttons = [...editor.querySelectorAll('button')];

  let copies: Copies = 4;
  let echo = buildEcho(word, copies);
  let previewTime: number | undefined;
  let replayFrame = 0;

  const replay = () => {
    cancelAnimationFrame(replayFrame);
    const start = performance.now();
    const step = (now: number) => {
      previewTime = reduced.matches ? echo.poster : clamp((now - start) / 1000, 0, echo.duration);
      echo.seek(previewTime, mobile.matches, 1);
      replayFrame = !reduced.matches && previewTime < echo.duration ? requestAnimationFrame(step) : 0;
    };
    step(start);
  };
  buttons.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => {
      const next = choices.find(n => String(n) === button.dataset.copies);
      if (next && copies !== next) {
        copies = next;
        count.textContent = String(copies);
        get('[data-quantity]').textContent = ['three', 'four', 'five', 'six'][copies - 3];
        for (const option of buttons) {
          if (option.dataset.copies) option.setAttribute('aria-pressed', String(option === button));
        }
        echo = buildEcho(word, copies);
        if (link.protocol === 'blob:') URL.revokeObjectURL(link.href);
        link.href = URL.createObjectURL(new Blob([JSON.stringify(introFilm(copies), null, 2)], { type: 'application/json' }));
      }
      replay();
    });
  });

  // Measure target boxes only on layout changes. The word is a single, live layer,
  // anchored first in the sentence and finally in the preview's own coordinate system.
  const mark = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, size: parseFloat(getComputedStyle(el).fontSize) };
  };
  let marks: ReturnType<typeof mark>[] = [];
  let pinned = false;
  const measure = (pin: boolean) => {
    pinned = pin;
    play.hidden = !pin;
    brief.style.transform = '';
    marks = [get('[data-mark="brief"]'), get('[data-mark="source"]'), get('[data-mark="stage"]'), screen].map(mark);
  };

  const drawWord = (time: number, shrink: number) => {
    const [direction, source, full, small] = marks;
    const match = beat(time, 2.45, 3.64);
    const expand = beat(time, 4.33, 5.18);
    const position = (key: keyof typeof small) => blend(
      blend(blend(direction[key], source[key], match), full[key], expand), small[key], shrink);
    const size = position('size');
    word.style.fontSize = size + 'px';
    word.style.transform = `translate(${position('x') - small.x}px, ${position('y') - small.y}px)`;
    word.style.color = `color-mix(in srgb, var(--ui-text-primary) ${match * 100}%, var(--accent))`;
    word.style.letterSpacing = mobile.matches ? blend(blend(-.045, -.055, match), -.058, expand) + 'em' : blend(-.047, -.058, match) + 'em';
    word.style.opacity = String(beat(time, 1.24, 1.66) * (time < 5.14 ? 1 - beat(time, 4.77, 5.14) : 1));
    // The title resolves, holds, then opens back into the editable pose during the shrink.
    const filmTime = time < 5.14 ? echo.duration : Math.min(echo.duration, time - 5.14);
    if (time < EDIT || reduced.matches) {
      cancelAnimationFrame(replayFrame);
      previewTime = undefined;
    }
    echo.seek(previewTime ?? blend(filmTime, echo.poster, shrink), mobile.matches, shrink);
  };

  const draw = (time: number) => {
    const t = pinned ? time : OPENING_SECONDS;
    const reveal = beat(t, 1.24, 1.66);
    const exit = beat(t, 4.26, 4.78);
    const shrink = beat(t, 7.42, EDIT);
    const edit = t >= EDIT;
    const showOpen = !pinned || t < .55;
    const handoff = beat(t, 7.92, EDIT);
    // Transfer focus before deactivating the old controls. Never scroll to the new target.
    if (edit) copy.inert = editor.inert = false;
    if (showOpen) opening.inert = false;
    if (!edit) {
      timeline.inert = false;
      timeline.style.visibility = '';
    }
    const focused = document.activeElement;
    if (edit && (timeline.contains(focused) || (pinned && opening.contains(focused)))) last.focus({ preventScroll: true });
    if (!edit && (copy.contains(focused) || editor.contains(focused))) (showOpen ? first : range).focus({ preventScroll: true });
    if (!showOpen && !edit && opening.contains(focused)) range.focus({ preventScroll: true });
    opening.inert = !showOpen;
    copy.inert = editor.inert = !edit;
    timeline.inert = !pinned || edit;

    const fieldTime = pinned ? t : 0;
    const unfold = beat(fieldTime, 0, 1.66);
    const write = beat(fieldTime, 2.3, 3.72);
    const open = beat(fieldTime, 4.25, 5.82);
    const resolve = beat(fieldTime, 5.82, 6.96);
    // Unfold from the right rail, then open out around the title. All six grounds
    // are the original pixel fields, independent of text, rules and controls.
    const levels = [1, unfold, write, open, resolve, pinned ? shrink : 0];
    fields.forEach((field, i) => {
      const k = levels[i];
      field.style.visibility = k && levels[i + 1] !== 1 ? 'inherit' : 'hidden';
      field.style.opacity = String(k);
      field.style.transform = k === 1 ? '' : i === 1 ? `translateX(${(1 - k) * 55}%)` : `scale(${1.18 - .18 * k})`;
    });

    opening.style.opacity = String(pinned ? 1 - beat(t, .36, 1.12) : 1);
    story.style.visibility = pinned && t > 1.24 && t < 5.18 ? '' : 'hidden';
    const drop = beat(t, 2.35, 2.98);
    fade(brief, reveal * (1 - drop), drop * 96);
    fade(subject, beat(t, 2.84, 3.56) * (1 - exit));
    const slide = beat(t, 2.75, 3.79);
    const travel = 1 - slide + exit;
    fade(file, slide * (1 - exit), mobile.matches ? travel * 40 : 0);
    if (!mobile.matches && travel) file.style.transform = `translateX(${travel * 240}px)`;
    copy.style.opacity = String(beat(t, 7.94, EDIT));
    fade(editor, shrink);
    fade(matte, shrink);
    stage.toggleAttribute('data-transit', !edit);
    drawWord(t, shrink);
    fade(timeline, 1 - handoff, handoff * 22);
    timeline.style.setProperty('--at', t * 10 + '%');
    const chapter = activeChapter(starts, t);
    labels.forEach((label, i) => label.toggleAttribute('data-active', i === chapter));
    const stamp = timecode(t);
    const display = mobile.matches ? stamp.slice(3) : stamp;
    if (code.textContent !== display) code.textContent = display;
    if (scene.textContent !== chapters[chapter].scene) scene.textContent = chapters[chapter].scene;
    range.value = t.toFixed(2);
    range.setAttribute('aria-valuetext', chapters[chapter].id + ', ' + t.toFixed(2) + ' seconds');
  };

  return { measure, draw, play, pause, cue, skip, range, last, first };
}
