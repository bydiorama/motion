import motion from '../../../../package.json';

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

export const studioFilms = [
  { title: 'Website showreel', label: 'Sir Edmund Hillary', still: 'hillary.jpg', alt: 'Climbers on a snowy face beneath “A legacy of discovery & adventure”.', width: 1080, height: 1350, ratio: '4:5' },
  { title: 'Festival identity film', label: 'Bratislava Jazz Days', still: 'jazz-days.jpg', alt: 'Pink festival posters and a portrait in a Bratislava Jazz Days collage.', width: 1080, height: 1920, ratio: '9:16' },
  { title: 'Product walkthrough', label: 'Diorama UI chat', still: 'agentic-ui.jpg', alt: 'A dark chat interface showing a plan and draft launch post.', width: 1080, height: 1350, ratio: '4:5' },
] as const;

export const themes = [
  { label: 'Light, blue accent', setting: '{"scheme": "light", "accent": "#2440F0"}', file: 'theme-blue.png' },
  { label: 'Light, red accent', setting: '{"scheme": "light", "accent": "#E8452C"}', file: 'theme-red.png' },
  { label: "This page’s theme", setting: '{"scheme": "dark", "accent": "#B4C5FF", …}', file: 'hockney.png' },
  { label: 'Built-in theme, Hockney', setting: '{"ui": "hockney", "scheme": "dark"}', file: 'theme-hockney.png' },
] as const;

export const installRoutes = [
  { title: 'Claude Code plugin', description: 'Adds the Motion skill and CLI to Claude Code.', command: '/plugin install motion --marketplace bydiorama/motion' },
  { title: 'Motion CLI', description: 'Preview and render film files from the terminal.', command: 'npm install @bydiorama/motion' },
] as const;
