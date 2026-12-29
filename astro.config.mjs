import { defineConfig } from 'astro/config';
import { adresses } from './outils/adresses.mjs';
const base = process.env.BASE || undefined;   // GitHub Pages : BASE=/filgrain SITE_URL=https://… (voir .github/workflows)
export default defineConfig({
  site: process.env.SITE_URL || 'https://filgrain.invalid', base, // domaine à acheter : [À DÉFINIR]
  integrations: [adresses(base)],
  devToolbar: { enabled: false },
  redirects: base ? {} : { '/pieces': '/fil', '/pieces/[id]': '/fil/[id]', '/cafe': '/grain', '/faq': '/questions' },   // les anciennes adresses n'ont jamais existé en ligne
  build: { inlineStylesheets: 'auto' },
  vite: { server: { fs: { allow: ['..'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 700 } },
});
