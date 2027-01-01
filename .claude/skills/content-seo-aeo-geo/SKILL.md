---
name: content-seo-aeo-geo
description: Shared SEO, AEO, and GEO content checklist for all pages, blog posts, and job listings (answer-first structure, JSON-LD schemas, llms.txt sync, and fast indexing).
---

# Content SEO, AEO & GEO Checklist

Apply this checklist whenever creating or updating any page, blog post, case study, or career/job listing.

## 1. Answer-First Structure (AEO)
- Start content with a concise **40–60 word** answer-first summary (`> **Quick Answer:**` or `> **Quick Summary:**`) directly answering the core user query.
- Use clear, descriptive `H1` → `H2` → `H3` hierarchy with **zero heading-level skips** (e.g., never jump `h1` → `h3`).
- Include at least one structured comparison table or step-by-step checklist for extractable AI answers.
- Add **4–5 concise FAQs** (each answer < 60 words) that do not duplicate body paragraphs verbatim.

## 2. Structured Data / JSON-LD
- **Blog / Article pages:** Emit `Article` / `BlogPosting` / `TechArticle` + `FAQPage` + `BreadcrumbList`.
- **Service / Landing pages:** Emit `Organization` / `ProfessionalService` / `Service` + `FAQPage` (whenever FAQ markup is present) + `BreadcrumbList`.
- **Careers / Job pages:** Emit `JobPosting` + `BreadcrumbList`.

## 3. GEO & `llms.txt` Sync
- Cite authoritative primary sources (official government portals, vendor documentation, standards bodies).
- Keep `llms.txt` and `llms-full.txt` in sync on every build (including published blog posts, services, and open job listings).
- Ensure every `<img>` has a descriptive `alt` attribute.

## 4. Meta, Canonical & Fast Indexing
- Title `<= 60` chars; meta description `120–155` chars (within `70–160` audit bounds); self-referencing canonical matching `trailingSlash` config.
- Verify before PR:
  1. `pnpm run check`
  2. `pnpm run build`
  3. `node .claude/skills/seo-page-audit/audit.mjs`
- After merge to `main`, verify `seo-on-deploy.yml` submits updated URLs to Google Search Console / IndexNow and `seo-update-lastmod.yml` keeps `lastmod` / sitemaps fresh.
