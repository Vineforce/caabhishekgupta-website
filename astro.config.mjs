import { defineConfig } from 'astro/config';

// Static output deploys directly to Cloudflare Pages (build command: `npm run build`, output dir: `dist`).
export default defineConfig({
  output: 'static',
});
