/**
 * The library's own renderer and films, straight from this repository. They are their own
 * chunks: nothing here loads until a chapter that plays a film is close.
 */
import type { Mounted, MountOptions } from '../../../../src/dom/mount.ts';
import type { Film } from '../../../../src/film/types.ts';

export type { Film, Mounted };
export type FilmName = 'craft-reel' | 'feature-announcement' | 'signal-reel' | 'bento-reel' | 'post-carousel' | 'showcase';

const films: Record<FilmName, () => Promise<{ default: unknown }>> = {
  'craft-reel': () => import('../../../../films/craft-reel.film.json'),
  'feature-announcement': () => import('../../../../films/feature-announcement.film.json'),
  'signal-reel': () => import('../../../../films/signal-reel.film.json'),
  'bento-reel': () => import('../../../../films/bento-reel.film.json'),
  'post-carousel': () => import('../../../../films/post-carousel.film.json'),
  'showcase': () => import('../../../../films/showcase.film.json'),
};

export const loadRenderer = () => import('../../../../src/dom/mount.ts');
/** A film file's own copy, safe to change before it is mounted. */
export const loadFilm = async (name: FilmName) => structuredClone((await films[name]()).default) as Film;

/** Mounts a film in a host and waits for its fonts and pictures. */
export async function mountFilm(host: HTMLElement, film: Film, options?: MountOptions): Promise<Mounted> {
  const { mount } = await loadRenderer();
  const mounted = mount(host, film, options);
  await mounted.ready;
  return mounted;
}
