import type { APIRoute } from 'astro';
import { SITE } from '~/data/site';
import { homeAbout, homeFaqs } from '~/data/home';
import { serviceCategories } from '~/data/services';

const abs = (path: string) => new URL(path, SITE.url).href;

// Machine-readable overview for large language models (llmstxt.org format).
export const GET: APIRoute = () => {
  const lines: string[] = [];

  lines.push(`# ${SITE.name}`, '');
  lines.push(`> ${SITE.description}`, '');
  lines.push(homeAbout.answer, '');

  lines.push('Key facts:', '');
  lines.push(`- Legal name: ${SITE.legalName}`);
  lines.push(`- Designation: ${SITE.founder.credentials}`);
  lines.push(`- Regions served: ${SITE.areaServed.join(', ')}`);
  for (const fact of homeAbout.facts) lines.push(`- ${fact.term}: ${fact.detail}`);
  lines.push(`- Contact: [${SITE.email}](mailto:${SITE.email})`, '');

  lines.push('## Practice Areas & Services', '');
  lines.push(`- [All Services](${abs('/services')}): Overview of direct tax, GST, audit, and corporate compliance services.`);
  for (const cat of serviceCategories) {
    lines.push(`- [${cat.title}](${abs(`/services#${cat.id}`)}): ${cat.description}`);
  }
  lines.push('');

  lines.push('## Frequently Asked Questions', '');
  lines.push(`- [FAQ section on Home](${abs('/#faq')})`, '');
  for (const faq of homeFaqs) {
    lines.push(`### ${faq.q}`, '', faq.a, '');
  }

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
