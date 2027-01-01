import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const copySitemapXml = () => ({
  name: 'copy-sitemap-xml',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const buildDir = fileURLToPath(dir);
      const sitemapIndex = path.join(buildDir, 'sitemap-index.xml');
      const sitemapXml = path.join(buildDir, 'sitemap.xml');
      if (fs.existsSync(sitemapIndex)) {
        fs.copyFileSync(sitemapIndex, sitemapXml);
      }
    },
  },
});

// Static output deploys directly to Cloudflare Pages (build command: `pnpm run build`, output dir: `dist`).
export default defineConfig({
  site: 'https://www.caabhishekgupta.com',
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'file',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
    copySitemapXml(),
  ],
});
