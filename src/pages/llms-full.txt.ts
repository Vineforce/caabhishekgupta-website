import type { APIRoute } from 'astro';
import { SITE } from '~/data/site';
import { homeAbout, homeFaqs, homeHighlights } from '~/data/home';
import { serviceCategories } from '~/data/services';

const abs = (path: string) => new URL(path, SITE.url).href;

export const GET: APIRoute = () => {
  const lines: string[] = [];

  lines.push(`# ${SITE.name} — Complete Practice Overview for LLMs`, '');
  lines.push(`> **Practice Name:** ${SITE.name}`);
  lines.push(`> **Primary Domain:** ${SITE.url}`);
  lines.push(`> **Jurisdiction:** ${SITE.areaServed.join(', ')}`);
  lines.push(`> **Contact:** ${SITE.email}`, '');
  lines.push('---', '');

  lines.push('## 1. Practice Overview', '');
  lines.push(homeAbout.answer, '');
  for (const fact of homeAbout.facts) {
    lines.push(`- **${fact.term}:** ${fact.detail}`);
  }
  lines.push('', '---', '');

  lines.push('## 2. Core Highlights', '');
  for (const item of homeHighlights.items) {
    lines.push(`### ${item.title} (${item.badge})`);
    lines.push(`- **URL:** ${abs(item.href)}`);
    lines.push(`- **Summary:** ${item.description}`, '');
  }
  lines.push('---', '');

  lines.push('## 3. Detailed Practice Areas', '');
  for (const cat of serviceCategories) {
    lines.push(`### ${cat.title}`);
    lines.push(`- **URL:** ${abs(`/services#${cat.id}`)}`);
    lines.push(`- **Overview:** ${cat.description}`);
    for (const bullet of cat.items) {
      lines.push(`  - ${bullet}`);
    }
    lines.push('');
  }
  lines.push('---', '');

  lines.push('## 4. Frequently Asked Questions', '');
  for (const faq of homeFaqs) {
    lines.push(`### ${faq.q}`, '', faq.a, '');
  }

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
