import { defineConfig, fontProviders } from 'astro/config';

// The homepage is a static document; routing and deployment remain out of scope.
export default defineConfig({
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Aspekta',
      cssVariable: '--font-aspekta',
      options: { variants: [{ src: ['./src/assets/fonts/AspektaVF.woff2'], weight: '100 900', style: 'normal' }] },
    },
    {
      provider: fontProviders.local(),
      name: 'Paper Mono',
      cssVariable: '--font-paper-mono',
      options: { variants: [{ src: ['./src/assets/fonts/PaperMonoVF.woff2'], weight: '100 800', style: 'normal' }] },
    },
  ],
});
