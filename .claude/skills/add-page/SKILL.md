---
name: add-page
description: Add a new page to caabhishekgupta.com using BaseLayout, typed data under src/data/, SEO metadata, and Schema.org JSON-LD.
---

# Add a page

1. **Create or update the data module** under `src/data/<page>.ts` with typed interfaces for headings, copy, cards, and FAQs.
2. **Create the Astro page** under `src/pages/<slug>.astro` wrapping content in `BaseLayout` from `~/layouts/BaseLayout.astro`.
3. **Configure SEO & AEO**:
   - Title <= 60 characters; description 70-160 characters.
   - Pass `jsonLd` using `webPageNode`, `breadcrumbNode`, and `faqPageNode` / `serviceCatalogNodes` from `~/data/schema`.
   - Exactly one `<h1>` per page; never skip heading levels (`h1` -> `h2` -> `h3`).
4. **Update navigation & GEO**:
   - Add the page to `SITE.nav` in `src/data/site.ts` if it belongs in primary navigation.
   - Add key summary links to `src/pages/llms.txt.ts` and `src/pages/llms-full.txt.ts` if relevant.
5. **Verify**: Run `release-checks` (`git add`, `pnpm run verify`, `pnpm run check`, `pnpm run build`, and `node .claude/skills/seo-page-audit/audit.mjs`).
