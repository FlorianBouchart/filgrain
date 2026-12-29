import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://filgrain.invalid', // domaine à acheter : [À DÉFINIR]
  devToolbar: { enabled: false },
  redirects: { '/pieces': '/fil', '/pieces/[id]': '/fil/[id]', '/cafe': '/grain', '/faq': '/questions' },
  build: { inlineStylesheets: 'auto' },
  vite: { server: { fs: { allow: ['..'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 700 } },
});
