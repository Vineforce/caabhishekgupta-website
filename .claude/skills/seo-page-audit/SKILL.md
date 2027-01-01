---
name: seo-page-audit
description: Audit caabhishekgupta.com pages in dist/ for on-page SEO, AEO, and structural issues (title, description, h1 count, heading skips, alt text, canonical, JSON-LD, noindex, internal links) and fix them.
---

# On-page SEO & AEO audit

## 1. Run the audit

Build first (`pnpm run build`), then run:

```bash
node .claude/skills/seo-page-audit/audit.mjs
node .claude/skills/seo-page-audit/audit.mjs --json
```

It checks every built HTML page for: title > 60 chars, description outside 70-160 chars, duplicates, `h1` count != 1, heading level skips, missing `alt`, missing canonical, missing or invalid JSON-LD, missing `BreadcrumbList`, FAQ section without `FAQPage`, `noindex`, and internal links ending in `.html` or `/`.

## 2. Fix issues

- **Heading skips**: Ensure every `<section>` has an `<h2>` before `<h3>` cards.
- **JSON-LD**: Add `webPageNode`, `breadcrumbNode`, and `faqPageNode` via `~/data/schema`.
- **Links**: Remove `.html` and trailing slashes on internal links.

## 3. Report & verify

Summarize issues found and fixed, then run `release-checks`.
