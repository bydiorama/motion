import motion from '../../../../package.json' with { type: 'json' };

export const version = motion.version;
const repo = 'https://github.com/bydiorama/motion';
const tree = repo + '/tree/main';
const blob = repo + '/blob/main';
export const links = {
  repo,
  docs: repo + '#readme',
  wizard: repo + '#start-with-a-brief',
  cli: repo + '#npm-package',
  studio: repo + '#films',
  craft: blob + '/docs/CRAFT.md',
  capture: repo + '#films',
  credits: blob + '/CREDITS.md',
  changelog: blob + '/CHANGELOG.md',
  films: tree + '/films',
  library: tree + '/library',
  moves: tree + '/library/primitives',
  stories: tree + '/library/narratives',
  styles: tree + '/library/styles',
  example: blob + '/films/feature-announcement.film.json',
  ui: 'https://ui.bydiorama.com/',
} as const;

export const sections = [
  ['intro', 'Intro'], ['films', 'Films'], ['brand', 'Brand'], ['workflow', 'Workflow'],
  ['direction', 'Direction'], ['library', 'Library'], ['craft', 'Craft'],
  ['questions', 'Questions'], ['install', 'Install'],
] as const;
export type SectionId = (typeof sections)[number][0];

export const mainNav = [
  ['Films', '#films'], ['Library', '#library'], ['Craft', '#craft'],
  ['Docs', links.docs], ['GitHub', links.repo],
];
export const footerNav = [
  ...mainNav.slice(0, 3), ['Changelog', links.changelog], ['Credits', links.credits], ['Diorama UI', links.ui],
];

export const media = (file: string) => '/media/filmstrip/' + file;
export const number = (index: number) => String(index + 1).padStart(2, '0');

export const starterFilms = [
  ['feature-announcement', 'Feature announcement', '16:9', 'feature'],
  ['signal-reel', 'Product walkthrough', '4:5', 'signal'],
  ['bento-reel', 'Brand introduction', '16:9', 'bento'],
  ['post-carousel', 'Social animation', '4:5', 'post'],
  ['showcase', 'Motion explainer', '16:9', 'showcase'],
  ['craft-reel', 'Move catalogue', '16:9', 'craft'],
] as const;

/** Each clip ends on its still. */
export const studioFilms = [
  { title: 'Website showreel', label: 'Sir Edmund Hillary', still: 'hillary.jpg', clip: 'hillary.mp4',alt: 'Climbers on a snowy face beneath “A legacy of discovery & adventure”.', width: 1080, height: 1350, ratio: '4:5' },
  { title: 'Festival identity film', label: 'Bratislava Jazz Days', still: 'jazz-days.jpg', clip: 'jazz-days.mp4',alt: 'Pink festival posters and a portrait in a Bratislava Jazz Days collage.', width: 1080, height: 1920, ratio: '9:16' },
  { title: 'Product walkthrough', label: 'Diorama UI chat', still: 'agentic-ui.jpg', clip: 'agentic-ui.mp4',alt: 'A dark chat interface showing a plan and draft launch post.', width: 1080, height: 1350, ratio: '4:5' },
] as const;

/** Five of the starter films in other looks, cut by `scripts/cut-clips.mjs`: `parts` are seconds of the render `source`. Each ends on its still. */
export const starterClips = [
  { title: 'Social animation', label: 'Post Carousel, Page look', source: 'post-page', parts: [[0, 10.5]], still: 'clip-post.jpg', clip: 'clip-post.mp4', alt: 'Twelve blue bars, from 100 hours in January to 82 in December, with a ribbon of light running through them.', width: 1080, height: 1350, ratio: '4:5' },
  { title: 'Move catalogue', label: 'Craft Reel, Hockney look', source: 'craft-hockney', parts: [[9.22, 17.9]], still: 'clip-craft.jpg', clip: 'clip-craft.mp4', alt: 'The figure 42k in black on pale pink, from 12k in January to 42k in August.', width: 1920, height: 1080, ratio: '16:9' },
  { title: 'Feature announcement', label: 'Feature Announcement, Page look', source: 'feature-page', parts: [[0, 7.8]], still: 'clip-feature.jpg', clip: 'clip-feature.mp4', alt: 'The answer “Tue 11–12” in white on blue.', width: 1920, height: 1080, ratio: '16:9' },
  { title: 'Brand introduction', label: 'Bento Reel, Paper look', source: 'bento-paper', parts: [[2, 8.1], [0, 1.95]], still: 'clip-bento.jpg', clip: 'clip-bento.mp4', alt: 'The word “ferro” in a grid of blue, red and paper tiles.', width: 1920, height: 1080, ratio: '16:9' },
  { title: 'Motion explainer', label: 'Showcase, Bit look', source: 'showcase-bit', parts: [[0, 7.1]], still: 'clip-showcase.jpg', clip: 'clip-showcase.mp4', alt: '“112 entries, one file each.” in white on black, set in a typewriter face.', width: 1920, height: 1080, ratio: '16:9' },
] as const;

/** `lead` is the setting that tells a theme apart: the one lit in the panel, and the only one a phone lists. */
interface Theme { label: string; caption: string; file: string; setting: readonly (readonly [string, string])[]; lead: number; more?: boolean }
/** Local time of Craft Reel’s poster in the fourth scene. */
export const brandFrame = 2.2;
export const themes: readonly Theme[] = [
  { label: 'Light, blue accent', caption: 'light blue', file: 'theme-blue.png', setting: [['scheme', 'light'], ['accent', '#2440F0']], lead: 1 },
  { label: 'Light, red accent', caption: 'light red', file: 'theme-red.png', setting: [['scheme', 'light'], ['accent', '#E8452C']], lead: 1 },
  { label: 'This page’s theme', caption: 'page theme', file: 'page-theme.png', setting: [['scheme', 'dark'], ['accent', '#B4C5FF']], lead: 1, more: true },
  { label: 'Built-in theme, Hockney', caption: 'Hockney dark', file: 'theme-hockney.png', setting: [['ui', 'hockney'], ['scheme', 'dark']], lead: 0 },
];

/** Three of the library's styles, with the length, summary and beat (in seconds) each file gives. */
export const motionStyles = [
  { name: 'editorial-type', length: '30–45 s', note: 'Typography is the hero.', beat: 1 },
  { name: 'dark-showcase', length: '35–50 s', note: 'Cinematic, dense, confident.', beat: 2 },
  { name: 'kinetic-poster', length: '6–10 s', note: 'A single poster frame that moves.', beat: 1.5 },
] as const;

export const installRoutes = [
  { title: 'Claude Code plugin', description: 'Adds the Motion skill and CLI to Claude Code.', command: '/plugin install motion --marketplace bydiorama/motion' },
  { title: 'Motion CLI', description: 'Preview and render film files from the terminal.', command: 'npm install @bydiorama/motion' },
] as const;
