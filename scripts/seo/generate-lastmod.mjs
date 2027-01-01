#!/usr/bin/env node
/**
 * Generates src/data/lastmod.json mapping each static route to its real
 * last-modified ISO timestamp (frontmatter updatedDate/lastUpdated if present,
 * otherwise latest git commit date of the page and its imported ~/data/* files).
 * Site-wide data files (SHARED_DATA) are not counted, so editing the company facts or schema
 * helpers does not restamp every page. Blog posts use their own updatedDate or publishDate.
 *
 * Requires git history (fetch-depth: 0 in CI). Never falls back to build time.
 * --dry-run prints the routes whose date would change and writes nothing.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PAGES_DIR = path.join(ROOT, 'src/pages');
const OUTPUT_FILE = path.join(ROOT, 'src/data/lastmod.json');

const IGNORED_PAGES = new Set(['404.astro']);

// Imported by almost every page; a change here is not a change to any one page's content.
const SHARED_DATA = new Set([
  'src/data/site.ts',
  'src/data/schema.ts',
  'src/data/navigation.ts',
  'src/data/lastmod.json',
  'src/data/teams/shared.ts',
]);

function walkAstroFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAstroFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.astro')) {
      results.push(full);
    }
  }
  return results;
}

function pageFileToRoute(relPath) {
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized === 'index.astro') return '/';
  if (normalized.endsWith('/index.astro')) {
    return '/' + normalized.slice(0, -'/index.astro'.length);
  }
  return '/' + normalized.slice(0, -'.astro'.length);
}

function extractFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : '';
}

function extractExplicitDate(frontmatter) {
  const match = frontmatter.match(/(?:updatedDate|lastUpdated|dateModified)\s*[:=]\s*['"]([^'"]+)['"]/);
  if (!match) return null;
  const parsed = new Date(match[1]);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function resolveDataImports(frontmatter) {
  const files = [];
  const importRegex = /from\s+['"]~\/data\/([^'"]+)['"]/g;
  for (const match of frontmatter.matchAll(importRegex)) {
    const spec = match[1];
    const candidates = [
      path.join(ROOT, 'src/data', `${spec}.ts`),
      path.join(ROOT, 'src/data', `${spec}.js`),
      path.join(ROOT, 'src/data', `${spec}.json`),
      path.join(ROOT, 'src/data', spec, 'index.ts'),
      path.join(ROOT, 'src/data', spec),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const rel = path.relative(ROOT, candidate).replace(/\\/g, '/');
        if (!SHARED_DATA.has(rel)) files.push(rel);
        break;
      }
    }
  }
  return files;
}

function getGitLastMod(relFiles) {
  if (relFiles.length === 0) return null;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...relFiles], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

// Each post's own date: updatedDate when set, otherwise publishDate (both live in the post object
// right after its slug). Returns [{ slug, date }] with date as ISO or null.
function extractBlogPosts() {
  const postsFile = path.join(ROOT, 'src/data/teams/blogs/posts.ts');
  if (!fs.existsSync(postsFile)) return [];
  const content = fs.readFileSync(postsFile, 'utf8');
  const matches = [...content.matchAll(/slug:\s*['"]([^'"]+)['"]/g)];
  return matches.map((match, i) => {
    const chunk = content.slice(match.index, matches[i + 1]?.index ?? content.length);
    const raw =
      chunk.match(/updatedDate:\s*['"]([^'"]+)['"]/)?.[1] ?? chunk.match(/publishDate:\s*['"]([^'"]+)['"]/)?.[1];
    const parsed = raw ? new Date(raw) : null;
    return { slug: match[1], date: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null };
  });
}

function main() {
  const astroFiles = walkAstroFiles(PAGES_DIR);
  const lastmodMap = {};

  for (const absFile of astroFiles) {
    const relFromPages = path.relative(PAGES_DIR, absFile).replace(/\\/g, '/');
    if (IGNORED_PAGES.has(relFromPages)) continue;

    const relFromRoot = path.relative(ROOT, absFile).replace(/\\/g, '/');
    const content = fs.readFileSync(absFile, 'utf8');
    const frontmatter = extractFrontmatter(content);
    const dataFiles = resolveDataImports(frontmatter);
    const trackedFiles = [relFromRoot, ...dataFiles];

    if (relFromPages === 'teams/blogs/[slug].astro') {
      const fallback = getGitLastMod([...trackedFiles, 'src/data/teams/blogs/posts.ts']);
      for (const { slug, date } of extractBlogPosts()) {
        const lastmod = date || fallback;
        if (lastmod) lastmodMap[`/teams/blogs/${slug}`] = lastmod;
      }
      continue;
    }

    if (relFromPages.includes('[')) continue;

    const route = pageFileToRoute(relFromPages);
    const explicit = extractExplicitDate(frontmatter);
    const gitDate = explicit || getGitLastMod(trackedFiles);
    if (gitDate) {
      lastmodMap[route] = gitDate;
    }
  }

  const sorted = Object.fromEntries(
    Object.entries(lastmodMap).sort(([a], [b]) => a.localeCompare(b)),
  );

  const previous = fs.existsSync(OUTPUT_FILE) ? JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf8')) : {};
  const changed = Object.keys(sorted).filter((route) => previous[route] !== sorted[route]);
  console.log(`Computed ${Object.keys(sorted).length} lastmod entries; ${changed.length} changed.`);
  for (const route of changed.slice(0, 50)) console.log(`  ${route}: ${previous[route] || '(none)'} -> ${sorted[route]}`);

  if (process.argv.includes('--dry-run')) {
    console.log('[dry-run] src/data/lastmod.json not written.');
    return;
  }
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
  console.log('Wrote src/data/lastmod.json');
}

main();
