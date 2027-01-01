// Lists pages in dist/ that receive fewer than N body links from other pages
// (header, nav and footer links are ignored). Run after `pnpm run build`.
//
//   node .claude/skills/internal-links/orphans.mjs        pages with < 2 inbound body links
//   node .claude/skills/internal-links/orphans.mjs 3      pages with < 3

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const min = Number(process.argv[2] ?? 2);
const dist = path.resolve('dist');
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith('.html') ? [full] : [];
  });
const routeOf = (file) =>
  '/' + path.relative(dist, file).replace(/\\/g, '/').replace(/(index)?\.html$/, '').replace(/\/$/, '');
const body = (html) => html.replace(/<(header|nav|footer)\b[\s\S]*?<\/\1>/gi, '');

const files = walk(dist).filter((f) => !f.endsWith('404.html'));
const inbound = new Map(files.map((f) => [routeOf(f), new Set()]));
for (const file of files) {
  const from = routeOf(file);
  for (const [, href] of body(readFileSync(file, 'utf8')).matchAll(/href="(\/[^"#?]*)"/g)) {
    const to = href.replace(/\/$/, '') || '/';
    if (to !== from && inbound.has(to)) inbound.get(to).add(from);
  }
}

const weak = [...inbound].filter(([r, s]) => r !== '/' && s.size < min).sort((a, b) => a[1].size - b[1].size);
for (const [route, sources] of weak) console.log(`${sources.size}\t${route}${sources.size ? '  <- ' + [...sources].join(', ') : ''}`);
console.log(`\n${weak.length} of ${inbound.size} pages have fewer than ${min} inbound body links.`);
