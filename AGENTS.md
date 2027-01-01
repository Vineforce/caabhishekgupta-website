# CA Abhishek Gupta Website — Agent Guide

Practice website for **CA Abhishek Gupta** (`https://caabhishekgupta.com`), Chartered Accountant offering Income Tax advisory, GST compliance, Statutory & Tax Audits, MCA/ROC filings, and Virtual CFO services. Built with Astro 7 (static output) and deployed to Cloudflare Pages.

## Commands

| Command           | Use                                                    |
| ----------------- | ------------------------------------------------------ |
| `pnpm run dev`    | Dev server, http://localhost:4321                      |
| `pnpm run check`  | Type and template check (`astro check`)                |
| `pnpm run verify` | File-name case and uncommitted import check            |
| `pnpm run build`  | Production build (`./dist`). Run after every batch.    |
| `pnpm run format` | Format `src/` with Prettier                            |

Node `>= 22.23.4` (pinned in `.nvmrc`). Path alias: `~/` = `src/`.

## Where Things Are

```
src/
  layouts/BaseLayout.astro     head, SEO/OG tags, canonical, JSON-LD @graph, header, footer
  data/
    site.ts                    practice facts, contact info, nav links (single source of truth)
    home.ts                    home page hero, highlights, FAQs, CTA
    services.ts                practice areas and service categories
    schema.ts                  JSON-LD helpers (AccountingService, Person, WebSite, WebPage, FAQPage, Service)
    lastmod.json               per-page last-modified dates for sitemap and JSON-LD
  pages/
    index.astro                home page
    services.astro             services & practice areas page
    llms.txt.ts                GEO summary for LLMs (/llms.txt)
    llms-full.txt.ts           GEO full knowledge base for LLMs (/llms-full.txt)
  styles/global.css            theme tokens and layout classes
public/
  robots.txt                   crawler & AI bot permissions (GEO/AEO) + sitemap
  _headers                     security headers, asset caching, llms.txt content-type
  _redirects                   Cloudflare Pages 301/302 redirects
scripts/
  verify.mjs                   pre-commit case & tracked-import check
  seo/                         Cloudflare Pages wait, sitemap submit, IndexNow, GSC index check
```

## Rules for Every Page (SEO, AEO & GEO)

1. **Data separation**: Content lives in typed data files under `src/data/`; `.astro` pages only lay it out.
2. **SEO**: Keep page `<title>` <= 60 characters and meta description 70-160 characters. Canonical URLs never end with a trailing slash (except `/`).
3. **AEO (Answer Engine Optimization)**: Wrap every page in `BaseLayout` with `jsonLd` (`WebPage` + `BreadcrumbList`; add `FAQPage` when the page has FAQs and `Service` for practice areas). Reference `ORG_ID`, `PERSON_ID`, and `WEBSITE_ID`.
4. **Heading hierarchy**: Exactly one `<h1>` per page. Never skip heading levels (`h1` -> `h2` -> `h3`).
5. **GEO (Generative Engine Optimization)**: Keep `src/data/home.ts`, `src/data/services.ts`, and `src/data/site.ts` accurate so `/llms.txt` and `/llms-full.txt` stay in sync automatically.
6. **ICAI & factual accuracy**: Never invent client names, numbers, testimonials, awards, or guaranteed tax-saving claims. Write in plain, accurate, professional English.
7. **Build safety (Cloudflare builds on Linux)**:
   - Use lowercase kebab-case for files in `src/assets/` and `public/`.
   - Stage new files with `git add` before running `pnpm run verify`, `pnpm run check`, and `pnpm run build`.

## Guardrails for Every AI Tool

1. **Never push directly to `main`. Never merge any PR.** Always work on a branch (`feat/...`, `fix/...`, `content/...`, `blog/<slug>`) and open a PR to `main`.
2. **Secrets**: Never read, print, paste, or commit `.env`, `.dev.vars`, service-account JSON, webhook URLs, or API keys.
3. **Personal data**: Never add private client names, PAN/GSTIN numbers, or unverified phone numbers.

## AI Tooling: Skills and Agents

Claude Code loads skills from `.claude/skills/` and agents from `.claude/agents/`; Antigravity uses `.agent/rules/` and `.agent/workflows/` pointing at the same procedures.

| Skill (`.claude/skills/`) | Use it to |
| ------------------------- | --------- |
| `add-page`                | Add a new page with typed data, SEO metadata, and JSON-LD. |
| `update-content`          | Update copy, services, FAQs, or contact details in `src/data/`. |
| `optimise-images`         | Add or optimize images within Cloudflare/Astro build limits. |
| `content-seo-aeo-geo`     | Apply the shared SEO, AEO and GEO checklist to any page, post or job listing (answer-first copy, JSON-LD, `llms.txt`, indexing). |
| `seo-page-audit`          | Audit built `dist/` pages for SEO, AEO, headings, canonicals, and JSON-LD. |
| `internal-links`          | Audit and improve internal linking across pages. |
| `seo-automation-ops`      | Diagnose or update SEO GitHub Actions and `scripts/seo/`. |
| `release-checks`          | Run `verify`, `check`, `build`, and `audit.mjs` before opening a PR. |
| `sequential-blog-branching` | Manage sequential blog/content branches without conflicts. |

| Agent (`.claude/agents/`) | Role | Writes code? |
| ------------------------- | ---- | ------------ |
| `page-builder`            | Builds pages, layouts, and data modules. | Yes |
| `content-writer`          | Writes practice copy, FAQs, and articles in `src/data/`. | Data files only |
| `asset-optimiser`         | Prepares and compresses images/icons. | Assets and imports only |
| `seo-specialist`          | Runs SEO/AEO/GEO audits, internal links, and `scripts/seo/`. | Yes, within SEO scope |
| `site-reviewer`           | Reviews diffs against `AGENTS.md` before a PR. | No (read-only) |
