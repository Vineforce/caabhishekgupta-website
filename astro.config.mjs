import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static output deploys directly to Cloudflare Pages (build command: `pnpm run build`, output dir: `dist`).
export default defineConfig({
  site: 'https://caabhishekgupta.com',
  output: 'static',
  trailingSlash: 'never',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
});
