import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://northall.me.uk',
  // Keep Pelican's URLs: /posts/<slug>/
  trailingSlash: 'always',
  build: { format: 'directory' },
});
