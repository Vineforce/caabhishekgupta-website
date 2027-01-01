// SEO audit of the built site. Reads dist/**/*.html (run `pnpm run build` first) and lists problems.
//
//   node .claude/skills/seo-page-audit/audit.mjs            all pages
//   node .claude/skills/seo-page-audit/audit.mjs teams/     only paths containing "teams/"
//   node .claude/skills/seo-page-audit/audit.mjs --json     machine-readable output
//
// Checks: title length and duplicates, description length and duplicates, one h1, heading
// level skips, images without alt, canonical, JSON-LD presence and parse, noindex, and
// internal links that do not match the site's trailing-slash setting or end in .html.
// Redirect pages and search-engine verification files are skipped.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const TRAILING_SLASH = 'never'; // same as trailingSlash in astro.config.mjs

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const filter = args.find((a) => !a.startsWith('--')) ?? '';
const dist = path.resolve('dist');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith('.html') ? [full] : [];
  });

let files;
try {
  files = walk(dist);
} catch {
  console.error('No dist/ folder. Run `pnpm run build` first.');
  process.exit(2);
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').trim();
const pick = (html, re) => (html.match(re)?.[1] ?? null);

const pages = [];
for (const file of files) {
  const rel = path.relative(dist, file).replace(/\\/g, '/');
  if (filter && !rel.includes(filter)) continue;
  if (rel === '404.html') continue;
  if (/^(google|yandex_)[0-9a-f]+\.html$/.test(rel)) continue;
  const html = readFileSync(file, 'utf8');
  if (/<meta http-equiv="refresh"/i.test(html)) continue;
  const route = '/' + rel.replace(/(index)?\.html$/, '').replace(/\/$/, '');
  const issues = [];

  const title = decode(pick(html, /<title>([\s\S]*?)<\/title>/i) ?? '');
  const desc = decode(pick(html, /<meta name="description" content="([^"]*)"/i) ?? '');
  if (!title) issues.push('missing <title>');
  else if (title.length > 60) issues.push(`title ${title.length} chars (> 60)`);
  if (!desc) issues.push('missing meta description');
  else if (desc.length > 160 || desc.length < 70) issues.push(`description ${desc.length} chars (want 70-160)`);

  const noindex = /<meta name="robots" content="[^"]*noindex/i.test(html);
  if (noindex) issues.push('noindex');
  if (!/<link rel="canonical" href="https:\/\/www\.caabhishekgupta\.com[^"]*"/i.test(html)) issues.push('missing or off-site canonical');

  const h1s = html.match(/<h1[\s>]/gi)?.length ?? 0;
  if (h1s !== 1) issues.push(`${h1s} h1 elements`);
  const levels = [...html.matchAll(/<h([1-6])[\s>]/gi)].map((m) => Number(m[1]));
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1] + 1) {
      issues.push(`heading skip h${levels[i - 1]} -> h${levels[i]}`);
      break;
    }
  }

  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const noAlt = imgs.filter((tag) => !/\salt(?=[\s=>/])/.test(tag)).length;
  if (noAlt) issues.push(`${noAlt} <img> without alt`);

  const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!ld.length) issues.push('no JSON-LD');
  const types = new Set();
  for (const [, body] of ld) {
    try {
      const data = JSON.parse(body);
      for (const node of data['@graph'] ?? [data]) [].concat(node['@type'] ?? []).forEach((t) => types.add(t));
    } catch {
      issues.push('JSON-LD does not parse');
    }
  }
  if (ld.length && !types.has('BreadcrumbList') && route !== '/') issues.push('no BreadcrumbList');
  const hasFaqSection = /<h2[^>]*>(?:(?!<\/h2>)[\s\S])*(FAQ|Frequently asked)/i.test(html);
  if (hasFaqSection && !types.has('FAQPage')) issues.push('FAQ markup without FAQPage');

  const badLinks = [...html.matchAll(/href="(\/[^"#?]*)"/g)]
    .map((m) => m[1])
    .filter((h) => h !== '/' && !h.startsWith('/_') && !h.startsWith('/cdn-cgi/'))
    .filter((h) => h.endsWith('.html') || (!/\.\w+$/.test(h) && h.endsWith('/') !== (TRAILING_SLASH === 'always')));
  if (badLinks.length) issues.push(`links with .html or wrong trailing slash: ${[...new Set(badLinks)].slice(0, 3).join(', ')}`);

  pages.push({ route, title, desc, types: [...types], issues });
}

for (const [key, label] of [['title', 'title'], ['desc', 'description']]) {
  const seen = new Map();
  for (const p of pages) if (p[key]) seen.set(p[key], [...(seen.get(p[key]) ?? []), p.route]);
  for (const [, routes] of seen) if (routes.length > 1) for (const r of routes) pages.find((p) => p.route === r).issues.push(`duplicate ${label} (${routes.length} pages)`);
}

const withIssues = pages.filter((p) => p.issues.length);
if (asJson) {
  console.log(JSON.stringify({ checked: pages.length, withIssues }, null, 2));
} else {
  for (const p of withIssues) console.log(`${p.route}\n  - ${p.issues.join('\n  - ')}`);
  console.log(`\nChecked ${pages.length} pages; ${withIssues.length} with issues.`);
}
