import { resolveEase } from '../../../../src/core/ease.ts';
import { echo } from '../../../../src/primitives/type/echo.ts';
import { DEFAULT_TOKENS } from '../../../../src/tokens.ts';
import { beat, introFilm, type Copies } from './opening.ts';

/** Use the primitive directly, so the first screen needs neither the studio nor the film renderer. */
export function buildEcho(host: HTMLElement, copies: Copies) {
  const film = introFilm(copies);
  const layer = film.scenes[0].layers[0];
  const params = {
    ...Object.fromEntries(Object.entries(echo.params).map(([name, spec]) => [name, spec.default])),
    ...layer.params,
  };
  // The host supplies the page theme. A slower departure keeps all four outlines apart
  // on the way up. The untuned expressive.out has nearly settled by this point.
  const easeOverrides = { 'expressive.out': [.501, 0, .207, 1] as const };
  const ctx = {
    size: film.size, fps: film.fps, seed: 1, tokens: DEFAULT_TOKENS, slots: {}, easeOverrides,
    ease: (spec: Parameters<typeof resolveEase>[0]) => resolveEase(spec, easeOverrides),
  };
  host.replaceChildren();
  let compact = false;
  const wide = ctx.ease('expressive.out');
  const narrow = resolveEase([.62, 0, .1, 1]);
  const instance = echo.build(host, layer.props, params, {
    ...ctx,
    ease: spec => spec === 'expressive.out' ? x => compact ? narrow(x) : wide(x) : ctx.ease(spec),
  });
  const duration = echo.duration(layer.props, params, ctx);
  const travel = duration - copies * params.lag;
  const distance = Number(echo.params.distance.default);
  const outlines = [...host.querySelectorAll<HTMLElement>('[aria-hidden]')];
  const colours = ['#435392', '#657cc4', '#91a7f2', '#cad6ff'];
  // The storyboard gives each outline its own blue and a finer weight than the
  // default. Keep the primitive's inherited stroke ink and colour each span.
  outlines.forEach((span, i) => {
    const ink = colours[Math.round(i * (colours.length - 1) / (copies - 1))];
    span.style.color = ink;
    span.style.setProperty('-webkit-text-stroke-width', 'max(1px, .007em)');
  });

  return {
    duration,
    poster: copies * params.lag + .36,
    seek(time: number, portrait: boolean, shrink: number) {
      compact = portrait && shrink === 0;
      instance.seek(time);
      outlines.forEach((span, i) => {
        span.style.opacity = String(Math.min(1, Number(span.style.opacity) * (copies + 1) / (i + 1)));
      });
      // Follow the rising stack, then recenter on the solid title as it lands.
      const rise = beat(time, .1, .68) * (1 - beat(time, .68, duration));
      const lift = portrait ? .55 : .582;
      // On the main stage the source title becomes the leading outline. Hollow
      // it out as the following copies rise into view. Replay starts from below.
      const lead = outlines[0];
      if (!shrink && time < .68) {
        const ease = compact ? narrow : wide;
        const atShot = distance * (1 - ease(.68 / travel));
        const start = rise * lift + (atShot - lift) * beat(time, 0, .68);
        // Keep the new strokes within a letter of the source until their own
        // trajectories catch up. The primitive still controls their stagger.
        outlines.forEach((span, i) => {
          const y = distance * (1 - ease(Math.max(0, time - i * params.lag) / travel));
          span.style.transform = `translateY(${Math.min(start + i * .21, y)}em)`;
        });
        lead.style.opacity = '1';
        lead.style.webkitTextFillColor = `color-mix(in srgb, var(--ui-text-primary) ${100 * (1 - beat(time, .05, .43))}%, transparent)`;
        lead.style.webkitTextStrokeColor = `color-mix(in srgb, color-mix(in srgb, #cad6ff ${100 * (1 - beat(time, .28, .68))}%, currentColor) ${100 * beat(time, 0, .16)}%, transparent)`;
      } else {
        lead.style.webkitTextFillColor = 'transparent';
        lead.style.webkitTextStrokeColor = '';
      }
      host.style.translate = `0 ${-rise * (lift + (.722 - lift) * shrink)}em`;
    },
  };
}
