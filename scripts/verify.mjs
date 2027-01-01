// Pre-commit checks for problems that `astro check` misses and that only show up
// in the Cloudflare Pages build (Linux, clean clone).
//
//   1. Imports: every local import (~/..., ./, ../) points at a file that is committed
//      to git with exactly that letter case. Windows ignores case and untracked files;
//      the build server does not.
//   2. Public paths: every "/..." asset string that looks like a file in public/
//      is committed with exact case.
//
// Usage: pnpm run verify   (exits 1 when anything is wrong)

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
const exact = new Set(tracked);
const byLower = new Map(tracked.map((file) => [file.toLowerCase(), file]));

const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/<!--[\s\S]*?-->/g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`])\/\/.*$/gm, (line, lead) => lead + ' '.repeat(line.length - lead.length));

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

const sources = tracked.filter((file) => /^src\/.*\.(astro|ts|tsx|js|mjs|md|mdx|css)$/.test(file));
const problems = { imports: [], publicFiles: [] };

for (const file of sources) {
  const text = stripComments(readFileSync(path.join(root, file), 'utf8'));

  for (const match of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
    const spec = match[1].split('?')[0];
    let target;
    if (spec.startsWith('~/')) target = path.posix.join('src', spec.slice(2));
    else if (spec.startsWith('./') || spec.startsWith('../')) target = path.posix.join(path.posix.dirname(file), spec);
    else continue;
    if (exact.has(target)) continue;
    if (tracked.some((t) => t.startsWith(`${target}.`) || t.startsWith(`${target}/index.`))) continue;
    const sameIgnoringCase = byLower.get(target.toLowerCase());
    problems.imports.push(
      `${file}:${lineOf(text, match.index)}  ${spec}  ->  ${sameIgnoringCase ? `case differs, git has ${sameIgnoringCase}` : 'file missing or not committed'}`
    );
  }

  for (const match of text.matchAll(/['"`(](\/[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp4|webm|pdf|woff2?))['"`)]/g)) {
    const target = `public${match[1]}`;
    if (exact.has(target)) continue;
    const sameIgnoringCase = byLower.get(target.toLowerCase());
    problems.publicFiles.push(
      `${file}:${lineOf(text, match.index)}  ${match[1]}  ->  ${sameIgnoringCase ? `case differs, git has ${sameIgnoringCase}` : 'not in public/ or not committed'}`
    );
  }
}

const total = Object.values(problems).reduce((sum, list) => sum + list.length, 0);
if (total > 0) {
  console.error(`verify failed (${total} issue${total === 1 ? '' : 's'}):`);
  for (const [group, list] of Object.entries(problems)) {
    if (list.length === 0) continue;
    console.error(`\n  ${group}:`);
    for (const item of list) console.error(`    ${item}`);
  }
  process.exit(1);
}

console.log(`verify passed (${sources.length} source files checked).`);
