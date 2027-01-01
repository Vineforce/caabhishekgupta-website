import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const lastmodPath = fileURLToPath(new URL('./src/data/lastmod.json', import.meta.url));
const lastmodMap = fs.existsSync(lastmodPath) ? JSON.parse(fs.readFileSync(lastmodPath, 'utf8')) : {};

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
      // The SEO workflow sends a page to IndexNow again only when its lastmod changes.
      serialize(item) {
        const lastmod = lastmodMap[new URL(item.url).pathname];
        if (lastmod) item.lastmod = lastmod;
        return item;
      },
    }),
    copySitemapXml(),
  ],
});
